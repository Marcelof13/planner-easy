import { Controller, Get, Post, Delete, Body, Param, UseInterceptors, UploadedFile, BadRequestException, UseGuards, Request } from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { Prisma } from '@prisma/client';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard/jwt-auth.guard';

@Controller('transactions')
@UseGuards(JwtAuthGuard)
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) { }

  @Post()
  create(@Body() createTransactionDto: Prisma.TransactionUncheckedCreateInput, @Request() req: any) {
    return this.transactionsService.create(createTransactionDto, req.user.id);
  }

  @Get()
  findAll(@Request() req: any) {
    return this.transactionsService.findAll(undefined, req.user.id);
  }

  @Get('account/:accountId')
  findAllByAccount(@Param('accountId') accountId: string, @Request() req: any) {
    return this.transactionsService.findAll(accountId, req.user.id);
  }

  @Post('upload-csv')
  @UseInterceptors(FileInterceptor('file'))
  uploadCsv(@UploadedFile() file: Express.Multer.File, @Body('accountId') accountId: string, @Request() req: any) {
    if (!file) {
      throw new BadRequestException('Arquivo não enviado');
    }

    // If accountId is provided in form-data, it will be used. If not, service will use userId to find default.
    return this.transactionsService.processCsv(file, accountId, req.user.id);
  }

  @Delete('bulk')
  deleteBulk(@Body('ids') ids: string[], @Request() req: any) {
    if (!ids || !Array.isArray(ids)) {
      throw new BadRequestException('A lista de IDs para exclusão é inválida.');
    }
    return this.transactionsService.deleteBulk(ids, req.user.id);
  }
}
