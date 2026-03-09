import { TransactionsService } from './transactions.service';
import { Prisma } from '@prisma/client';
export declare class TransactionsController {
    private readonly transactionsService;
    constructor(transactionsService: TransactionsService);
    create(createTransactionDto: Prisma.TransactionUncheckedCreateInput, req: any): Promise<{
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
    findAll(req: any): Promise<({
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
    findAllByAccount(accountId: string, req: any): Promise<({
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
    uploadCsv(file: Express.Multer.File, accountId: string, req: any): Promise<{
        message: string;
        count: number;
    }>;
    deleteBulk(ids: string[], req: any): Promise<{
        message: string;
        count: number;
    }>;
}
