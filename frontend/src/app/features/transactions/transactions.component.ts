import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { TransactionService } from '../../core/services/transaction.service';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './transactions.component.html',
  styleUrl: './transactions.component.scss'
})
export class TransactionsComponent implements OnInit {
  authService = inject(AuthService);
  transactionService = inject(TransactionService);
  http = inject(HttpClient);
  router = inject(Router);

  userProfile: any = null;
  transactions: any[] = [];
  selectedIds: string[] = [];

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
        this.logout();
      }
    });
  }

  loadTransactions() {
    const token = localStorage.getItem('planner_token');
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

    this.http.get('http://localhost:3001/transactions', { headers }).subscribe({
      next: (res: any) => {
        this.transactions = res;
        this.selectedIds = []; // clear selection on reload
      },
      error: (err) => {
        console.error('Error loading transactions', err);
      }
    });
  }

  toggleSelection(id: string) {
    if (this.selectedIds.includes(id)) {
      this.selectedIds = this.selectedIds.filter(item => item !== id);
    } else {
      this.selectedIds.push(id);
    }
  }

  deleteSelected() {
    if (this.selectedIds.length === 0) return;
    if (!confirm('Tem certeza que deseja excluir as transações selecionadas?')) return;

    const token = localStorage.getItem('planner_token');
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

    this.http.delete('http://localhost:3001/transactions/bulk', { headers, body: { ids: this.selectedIds } }).subscribe({
      next: () => {
        this.loadTransactions();
      },
      error: (err) => {
        console.error('Erro ao excluir transações', err);
        alert('Erro ao excluir transações.');
      }
    });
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

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (!file.name.endsWith('.csv')) {
        alert('Por favor, selecione um arquivo CSV.');
        return;
      }

      const formData = new FormData();
      formData.append('file', file);
      formData.append('accountId', 'default');

      const token = localStorage.getItem('planner_token');
      const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

      this.http.post('http://localhost:3001/transactions/upload-csv', formData, { headers }).subscribe({
        next: (res: any) => {
          alert(res.message);
          this.loadTransactions();
          event.target.value = null;
        },
        error: (err) => {
          console.error('Error uploading CSV', err);
          alert(err.error?.message || 'Erro ao processar arquivo CSV.');
          event.target.value = null;
        }
      });
    }
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
