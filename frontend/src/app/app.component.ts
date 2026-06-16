import { Component, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CarbonService } from './core/carbon.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  carbonService = inject(CarbonService);
  
  // Auth Form State
  email = '';
  password = '';
  isSignUp = false;
  errorMessage = '';

  constructor() {}

  handleLogin() {
    this.errorMessage = '';
    if (!this.email) {
      this.errorMessage = 'Please enter an email address.';
      return;
    }
    
    // Call service auth
    this.carbonService.loginWithEmail(this.email);
    this.email = '';
    this.password = '';
  }

  handleGoogleLogin() {
    this.errorMessage = '';
    this.carbonService.loginWithGoogle();
  }

  handleLogout() {
    this.carbonService.logout();
  }
}
