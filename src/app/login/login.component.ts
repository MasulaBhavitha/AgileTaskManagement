import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AngularFireAuth } from '@angular/fire/compat/auth';
import { User } from '../models/user.model';

@Component({
    selector: 'app-login',
    templateUrl: './login.component.html',
    styleUrls: ['./login.component.css']
})
export class LoginComponent {
    email = '';
    password = '';
    errorMessage = '';
    showLoginSuccess = false;
    showResetForm = false;
    resetEmail = '';
    resetMessage = '';
    resetError = '';

    constructor(
        private router: Router,
        private authService: AuthService,
        private afAuth: AngularFireAuth
    ) { }

    private setLocalSession(email: string, displayName?: string | null) {
        const rawUsers = localStorage.getItem('users');
        const users: User[] = rawUsers ? JSON.parse(rawUsers) as User[] : [];

        let userProfile = users.find((u: User) => u.email === email);
        if (!userProfile) {
            const fallbackName = displayName?.trim() || email.split('@')[0];
            userProfile = {
                email,
                username: fallbackName,
                role: 'student',
                avatar: 'explorer'
            };
            users.push(userProfile);
            localStorage.setItem('users', JSON.stringify(users));
        }

        localStorage.setItem('currentUser', JSON.stringify(userProfile));
    }

    toggleReset() {
        this.showResetForm = !this.showResetForm;
        this.resetMessage = '';
        this.resetError = '';
    }

    async onLogin() {
        this.errorMessage = '';
        if (!this.email || !this.password) {
            this.errorMessage = 'Please enter email and password.';
            return;
        }
        try {
            await this.authService.emailLogin(this.email, this.password);
            const fbUser = await this.afAuth.currentUser;
            this.setLocalSession(this.email, fbUser?.displayName);
            this.showLoginSuccess = true;
            setTimeout(() => {
                this.router.navigate(['/board']);
            }, 500);
        } catch (error: unknown) {
            this.errorMessage = error instanceof Error ? error.message : 'Login failed.';
        }
    }

    async onResetPassword() {
        this.resetError = '';
        this.resetMessage = '';

        if (!this.resetEmail || !this.resetEmail.includes('@')) {
            this.resetError = 'Please enter a valid email address.';
            return;
        }

        try {
            await this.authService.forgotPassword(this.resetEmail);
            this.resetMessage = 'Reset link sent. Check your email.';
        } catch (error: unknown) {
            this.resetError = error instanceof Error ? error.message : 'Failed to send reset email.';
        }
    }

    async onGoogleLogin() {
        this.errorMessage = '';
        try {
            const result = await this.authService.googleSignIn();
            const user = result.user;
            const email = user?.email ?? '';
            if (!email) {
                throw new Error('No email returned from Google account.');
            }
            this.setLocalSession(email, user?.displayName);
            this.router.navigate(['/board']);
        } catch (error: unknown) {
            this.errorMessage = error instanceof Error ? error.message : 'Google sign-in failed.';
        }
    }
}
