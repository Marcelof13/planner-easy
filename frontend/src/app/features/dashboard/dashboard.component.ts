import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { TransactionService } from '../../core/services/transaction.service';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  authService = inject(AuthService);
  transactionService = inject(TransactionService);
  http = inject(HttpClient);
  router = inject(Router);

  userProfile: any = null;
  transactions: any[] = [];
  totalExpenses: number = 0;

  isModalOpen = false;
  newTx = {
    description: '',
    amount: null as number | null,
    type: 'EXPENSE',
    date: new Date().toISOString().split('T')[0],
    paymentMethod: 'CREDIT_CARD'
  };

  ngOnInit() {
    this.fetchProfile();
  }

  fetchProfile() {
    const token = localStorage.getItem('planner_token');
    if (!token) {
      this.router.navigate(['/login']);
      return;
    }

    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    this.http.get('http://localhost:3001/auth/profile', { headers }).subscribe({
      next: (profile: any) => {
        this.userProfile = profile;
        this.loadTransactions();
      },
      error: () => {
        this.logout(); // Token invalid or expired
      }
    });
  }

  loadTransactions() {
    // We pass undefined accountId and rely on the backend to use the token's user ID
    interface TransactionResponse {
      id: string; amount: number; type: string; date: string; description: string; paymentMethod: string; status: string;
    }
    const token = localStorage.getItem('planner_token');
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

    this.http.get('http://localhost:3001/transactions', { headers }).subscribe({
      next: (res: any) => {
        this.transactions = res;
        this.calculateTotals();
      },
      error: (err) => {
        console.error('Error loading transactions', err);
      }
    });
  }

  calculateTotals() {
    this.totalExpenses = this.transactions
      .filter(t => t.type === 'EXPENSE')
      .reduce((sum, t) => sum + t.amount, 0);
  }

  openTransactionModal() {
    this.isModalOpen = true;
    this.newTx = {
      description: '',
      amount: null,
      type: 'EXPENSE',
      date: new Date().toISOString().split('T')[0],
      paymentMethod: 'CREDIT_CARD'
    };
  }

  closeTransactionModal() {
    this.isModalOpen = false;
  }

  saveTransaction() {
    if (!this.newTx.description || !this.newTx.amount || !this.newTx.date) {
      alert('Preencha os campos obrigatórios.');
      return;
    }

    const token = localStorage.getItem('planner_token');
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

    const payload = {
      ...this.newTx,
      date: new Date(`${this.newTx.date}T12:00:00Z`).toISOString()
    };

    this.http.post('http://localhost:3001/transactions', payload, { headers }).subscribe({
      next: () => {
        this.closeTransactionModal();
        this.loadTransactions();
      },
      error: (err) => {
        console.error('Error saving transaction', err);
        alert('Erro ao salvar transação.');
      }
    });
  }



  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
