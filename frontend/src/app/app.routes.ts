import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
  },
  {
    path: 'calculator',
    loadComponent: () => import('./features/calculator/calculator.component').then(m => m.CalculatorComponent)
  },
  {
    path: 'advisor',
    loadComponent: () => import('./features/advisor/advisor.component').then(m => m.AdvisorComponent)
  },
  {
    path: 'community',
    loadComponent: () => import('./features/community/community.component').then(m => m.CommunityComponent)
  },
  {
    path: 'offsets',
    loadComponent: () => import('./features/offsets/offsets.component').then(m => m.OffsetsComponent)
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
