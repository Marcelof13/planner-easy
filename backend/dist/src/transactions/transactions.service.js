"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransactionsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
let TransactionsService = class TransactionsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getOrCreateDefaultAccount(userId) {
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
    async create(createTransactionDto, userId) {
        if (!createTransactionDto.accountId && userId) {
            const account = await this.getOrCreateDefaultAccount(userId);
            createTransactionDto.accountId = account.id;
        }
        return this.prisma.transaction.create({
            data: createTransactionDto,
        });
    }
    async findAll(accountId, userId) {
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
    async processCsv(file, accountId, userId) {
        if (!file) {
            throw new common_1.BadRequestException('Nenhum arquivo enviado.');
        }
        let targetAccountId = accountId;
        if ((!targetAccountId || targetAccountId === 'default') && userId) {
            const account = await this.getOrCreateDefaultAccount(userId);
            targetAccountId = account.id;
        }
        if (!targetAccountId) {
            throw new common_1.BadRequestException('accountId não fornecido.');
        }
        const csvData = file.buffer.toString('utf-8');
        const lines = csvData.split('\n').map(line => line.trim()).filter(line => line.length > 0);
        const firstLine = lines[0];
        const delimiter = firstLine.includes(';') ? ';' : ',';
        const transactionsToCreate = [];
        for (let i = 1; i < lines.length; i++) {
            const columns = lines[i].split(delimiter).map(c => c.replace(/"/g, '').trim());
            let date = null;
            let description = 'Sem Descrição';
            let amount = 0;
            let hasAmount = false;
            for (const col of columns) {
                if (!date && (col.includes('/') || col.includes('-')) && /\d/.test(col)) {
                    const parts = col.split(/[\/-]/);
                    if (parts.length === 3) {
                        if (parts[0].length === 4) {
                            date = new Date(`${parts[0]}-${parts[1]}-${parts[2]}T12:00:00Z`);
                        }
                        else {
                            date = new Date(`${parts[2]}-${parts[1]}-${parts[0]}T12:00:00Z`);
                        }
                    }
                }
                else if (col.length > 2 && isNaN(Number(col.replace(',', '.'))) && !col.match(/^-?\d+([\.,]\d+)*$/)) {
                    description = col;
                }
                else if (!hasAmount && (/^-?\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(col) || /^-?\d+(\.\d{1,2})?$/.test(col) || /^-?\d+([\.,]\d+)?$/.test(col))) {
                    let cleanNumberStr = col;
                    const lastCommaIndex = cleanNumberStr.lastIndexOf(',');
                    const lastDotIndex = cleanNumberStr.lastIndexOf('.');
                    if (lastCommaIndex > lastDotIndex) {
                        cleanNumberStr = cleanNumberStr.replace(/\./g, '').replace(',', '.');
                    }
                    else if (lastDotIndex > lastCommaIndex && lastCommaIndex !== -1) {
                        cleanNumberStr = cleanNumberStr.replace(/,/g, '');
                    }
                    else if (lastDotIndex !== -1 && lastCommaIndex === -1 && col.split('.').length > 2) {
                        cleanNumberStr = cleanNumberStr.replace(/\./g, '');
                    }
                    else if (lastCommaIndex !== -1 && lastDotIndex === -1 && col.split(',').length > 2) {
                        cleanNumberStr = cleanNumberStr.replace(/,/g, '');
                    }
                    else if (lastCommaIndex !== -1 && lastDotIndex === -1) {
                        cleanNumberStr = cleanNumberStr.replace(',', '.');
                    }
                    const parsed = parseFloat(cleanNumberStr);
                    if (!isNaN(parsed) && col !== '') {
                        amount = parsed;
                        hasAmount = true;
                    }
                }
            }
            if (hasAmount && date && !isNaN(date.getTime())) {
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
            throw new common_1.BadRequestException('Nenhuma transação válida encontrada no CSV. Verifique o formato.');
        }
        const result = await this.prisma.transaction.createMany({
            data: transactionsToCreate
        });
        return {
            message: `${result.count} transações importadas com sucesso.`,
            count: result.count
        };
    }
    async deleteBulk(ids, userId) {
        if (!ids || ids.length === 0) {
            throw new common_1.BadRequestException('Nenhum ID fornecido para exclusão.');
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
};
exports.TransactionsService = TransactionsService;
exports.TransactionsService = TransactionsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], TransactionsService);
//# sourceMappingURL=transactions.service.js.map