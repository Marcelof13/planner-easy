import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
export declare class TransactionsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getOrCreateDefaultAccount(userId: string): Promise<{
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        type: string;
        balance: number;
        userId: string;
    }>;
    create(createTransactionDto: Prisma.TransactionUncheckedCreateInput, userId?: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        type: string;
        amount: number;
        date: Date;
        description: string;
        paymentMethod: string | null;
        status: string;
        isFixed: boolean;
        accountId: string;
        categoryId: string | null;
    }>;
    findAll(accountId?: string, userId?: string): Promise<({
        category: {
            name: string;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            color: string | null;
            limit: number | null;
        } | null;
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        type: string;
        amount: number;
        date: Date;
        description: string;
        paymentMethod: string | null;
        status: string;
        isFixed: boolean;
        accountId: string;
        categoryId: string | null;
    })[]>;
    processCsv(file: Express.Multer.File, accountId: string, userId?: string): Promise<{
        message: string;
        count: number;
    }>;
    deleteBulk(ids: string[], userId: string): Promise<{
        message: string;
        count: number;
    }>;
}
