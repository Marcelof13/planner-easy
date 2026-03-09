import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Transaction {
    id?: string;
    amount: number;
    type: string;
    date: string | Date;
    description: string;
    paymentMethod?: string;
    status?: string;
    accountId: string;
    categoryId?: string;
}

@Injectable({
    providedIn: 'root'
})
export class TransactionService {
    private http = inject(HttpClient);
    private apiUrl = 'http://localhost:3001/transactions';

    create(transaction: Transaction): Observable<any> {
        return this.http.post(this.apiUrl, transaction);
    }

    getAll(accountId?: string): Observable<any> {
        if (accountId) {
            return this.http.get(`${this.apiUrl}/account/${accountId}`);
        }
        return this.http.get(this.apiUrl);
    }

    uploadCsv(file: File, accountId: string): Observable<any> {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('accountId', accountId);

        return this.http.post(`${this.apiUrl}/upload-csv`, formData);
    }

    deleteBulk(ids: string[]): Observable<any> {
        return this.http.delete(`${this.apiUrl}/bulk`, { body: { ids } });
    }
}
