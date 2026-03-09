import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) { }

  async getOrCreateDefaultAccount(userId: string) {
    let account = await this.prisma.account.findFirst({
      where: { userId }
    });
    if (!account) {
      account = await this.prisma.account.create({
        data: {
          name: 'Conta Principal',
          type: 'CHECKING',
          userId,
          balance: 0
        }
      });
    }
    return account;
  }

  async create(createTransactionDto: Prisma.TransactionUncheckedCreateInput, userId?: string) {
    if (!createTransactionDto.accountId && userId) {
      const account = await this.getOrCreateDefaultAccount(userId);
      createTransactionDto.accountId = account.id;
    }
    return this.prisma.transaction.create({
      data: createTransactionDto,
    });
  }

  async findAll(accountId?: string, userId?: string) {
    let targetAccountId = accountId;
    if (!targetAccountId && userId) {
      const account = await this.getOrCreateDefaultAccount(userId);
      targetAccountId = account.id;
    }
    return this.prisma.transaction.findMany({
      where: targetAccountId ? { accountId: targetAccountId } : undefined,
      orderBy: { date: 'desc' },
      include: {
        category: true,
      }
    });
  }

  async processCsv(file: Express.Multer.File, accountId: string, userId?: string) {
    if (!file) {
      throw new BadRequestException('Nenhum arquivo enviado.');
    }

    let targetAccountId = accountId;
    if ((!targetAccountId || targetAccountId === 'default') && userId) {
      const account = await this.getOrCreateDefaultAccount(userId);
      targetAccountId = account.id;
    }

    if (!targetAccountId) {
      throw new BadRequestException('accountId não fornecido.');
    }

    const csvData = file.buffer.toString('utf-8');
    const lines = csvData.split('\n').map(line => line.trim()).filter(line => line.length > 0);

    // Tentativa de detectar delimitador
    const firstLine = lines[0];
    const delimiter = firstLine.includes(';') ? ';' : ',';

    const transactionsToCreate: Prisma.TransactionUncheckedCreateInput[] = [];

    // Ignora possível cabeçalho se a primeira linha não parecer dados (vamos pular a primeira linha se tiver letras e o resto não, ou apenas rodar um regex no valor)
    // Para simplificar, assumimos um formato genérico: Data, Descrição, Valor
    // Vamos procurar a primeira coluna de data, a primeira coluna de descrição e a primeira de valor.

    for (let i = 1; i < lines.length; i++) {
      const columns = lines[i].split(delimiter).map(c => c.replace(/"/g, '').trim());

      let date: Date | null = null;
      let description = 'Sem Descrição';
      let amount = 0;
      let hasAmount = false;

      for (const col of columns) {
        // Tenta achar data DD/MM/YYYY ou YYYY-MM-DD
        if (!date && (col.includes('/') || col.includes('-')) && /\d/.test(col)) {
          const parts = col.split(/[\/-]/);
          if (parts.length === 3) {
            // YYYY-MM-DD
            if (parts[0].length === 4) {
              date = new Date(`${parts[0]}-${parts[1]}-${parts[2]}T12:00:00Z`);
            } else { // DD/MM/YYYY
              date = new Date(`${parts[2]}-${parts[1]}-${parts[0]}T12:00:00Z`);
            }
          }
        }
        // Se não for data nem valor numérico claro, assume descrição
        else if (col.length > 2 && isNaN(Number(col.replace(',', '.'))) && !col.match(/^-?\d+([\.,]\d+)*$/)) {
          description = col;
        }
        // Tenta achar valor numérico 
        else if (!hasAmount && (/^-?\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(col) || /^-?\d+(\.\d{1,2})?$/.test(col) || /^-?\d+([\.,]\d+)?$/.test(col))) {
          // Normaliza o número:
          // Se tiver vírgula e ponto, assumimos que o último é o decimal
          let cleanNumberStr = col;
          const lastCommaIndex = cleanNumberStr.lastIndexOf(',');
          const lastDotIndex = cleanNumberStr.lastIndexOf('.');

          if (lastCommaIndex > lastDotIndex) {
            // Vírgula é decimal (BR) -> removemos os pontos de milhar e trocamos a vírgula para ponto
            cleanNumberStr = cleanNumberStr.replace(/\./g, '').replace(',', '.');
          } else if (lastDotIndex > lastCommaIndex && lastCommaIndex !== -1) {
            // Ponto é decimal (US com milhar separado por vírgula) -> removemos a vírgula de milhar
            cleanNumberStr = cleanNumberStr.replace(/,/g, '');
          } else if (lastDotIndex !== -1 && lastCommaIndex === -1 && col.split('.').length > 2) {
            // Apenas pontos, e mais de um (ex: 1.000.00) -> BR mas escrito errado? removemos tudo menos o último. Mas para simplificar apenas removemos os separadores
            cleanNumberStr = cleanNumberStr.replace(/\./g, '');
          } else if (lastCommaIndex !== -1 && lastDotIndex === -1 && col.split(',').length > 2) {
            // Apenas virgulas, mais de uma (ex: 1,000,00) -> US mas escrito errado?
            cleanNumberStr = cleanNumberStr.replace(/,/g, '');
          } else if (lastCommaIndex !== -1 && lastDotIndex === -1) {
            // Só uma vírgula (Padrão BR)
            cleanNumberStr = cleanNumberStr.replace(',', '.');
          }
          // se for só um ponto (US simples), o cleanNumberStr já é válido.

          const parsed = parseFloat(cleanNumberStr);
          if (!isNaN(parsed) && col !== '') {
            amount = parsed;
            hasAmount = true;
          }
        }
      }

      if (hasAmount && date && !isNaN(date.getTime())) {
        // Ignora pagamento de fatura (geralmente positivos no contexto de que é a fatura do cartão, ou negativos, depende do banco)
        // O usuário disse: "ignorando qualquer valorres negativos de pagamento de fatura, lançando somente as saídas."
        // Então vamos ignorar se for valor < 0
        if (amount > 0) {
          transactionsToCreate.push({
            amount: amount,
            type: 'EXPENSE',
            date: date,
            description: description,
            paymentMethod: 'CREDIT_CARD',
            status: 'COMPLETED',
            accountId: targetAccountId
          });
        }
      }
    }

    if (transactionsToCreate.length === 0) {
      throw new BadRequestException('Nenhuma transação válida encontrada no CSV. Verifique o formato.');
    }

    // Insert many
    const result = await this.prisma.transaction.createMany({
      data: transactionsToCreate
    });

    return {
      message: `${result.count} transações importadas com sucesso.`,
      count: result.count
    };
  }

  async deleteBulk(ids: string[], userId: string) {
    if (!ids || ids.length === 0) {
      throw new BadRequestException('Nenhum ID fornecido para exclusão.');
    }

    const result = await this.prisma.transaction.deleteMany({
      where: {
        id: { in: ids },
        account: {
          userId: userId
        }
      }
    });

    return {
      message: `${result.count} transações excluídas com sucesso.`,
      count: result.count
    };
  }
}
