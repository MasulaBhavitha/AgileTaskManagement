import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { User } from '../models/user.model';

@Component({
    selector: 'app-signup',
    templateUrl: './signup.component.html',
    styleUrls: ['./signup.component.css']
})
export class SignupComponent {
    email = '';
    username = '';
    password = '';
    confirmPassword = '';
    avatar = 'explorer';
    role = 'student';
    errorMessage = '';
    constructor(private router: Router, private authService: AuthService) { }

    private setLocalSession(email: string, displayName?: string | null) {
        const rawUsers = localStorage.getItem('users');
        const users: User[] = rawUsers ? JSON.parse(rawUsers) as User[] : [];

        let userProfile = users.find((u: User) => u.email === email);
        if (!userProfile) {
            const fallbackName = displayName?.trim() || email.split('@')[0];
            userProfile = {
                email,
                username: fallbackName,
                role: this.role || 'student',
                avatar: this.avatar || 'explorer'
            };
            users.push(userProfile);
            localStorage.setItem('users', JSON.stringify(users));
        } else {
            userProfile = {
                ...userProfile,
                username: userProfile.username || displayName?.trim() || userProfile.username,
                role: userProfile.role || this.role || 'student',
                avatar: userProfile.avatar || this.avatar || 'explorer'
            };
            const existingIndex = users.findIndex((u: User) => u.email === email);
            if (existingIndex !== -1) {
                users[existingIndex] = userProfile;
                localStorage.setItem('users', JSON.stringify(users));
            }
        }

        localStorage.setItem('currentUser', JSON.stringify(userProfile));
    }

    async onGoogleSignup() {
        this.errorMessage = '';
        try {
            const result = await this.authService.googleSignIn();
            const user = result.user;
            const email = user?.email ?? '';
            if (!email) {
                throw new Error('No email returned from Google account.');
            }
            this.email = email;
            this.setLocalSession(email, user?.displayName);
            this.router.navigate(['/board']);
        } catch (error: unknown) {
            this.errorMessage = error instanceof Error ? error.message : 'Google sign-in failed.';
        }
    }

    async onSignup() {
        this.errorMessage = '';
        if (!this.email || !this.username || !this.password || !this.confirmPassword || !this.role) {
            this.errorMessage = 'Please fill in all required fields.';
            return;
        }

        if (this.password !== this.confirmPassword) {
            this.errorMessage = 'Passwords do not match.';
            return;
        }

        try {
            await this.authService.emailSignup(this.email, this.password, this.username);
            const rawUsers = localStorage.getItem('users');
            const users: User[] = rawUsers ? JSON.parse(rawUsers) as User[] : [];
            const existingIndex = users.findIndex((u: User) => u.email === this.email);
            const userProfile: User = {
                email: this.email,
                username: this.username.trim(),
                role: this.role,
                avatar: this.avatar
            };
            if (existingIndex !== -1) {
                users[existingIndex] = { ...users[existingIndex], ...userProfile };
            } else {
                users.push(userProfile);
            }
            localStorage.setItem('users', JSON.stringify(users));
            localStorage.setItem('currentUser', JSON.stringify(userProfile));
            this.router.navigate(['/board']);
        } catch (error: unknown) {
            this.errorMessage = error instanceof Error ? error.message : 'Signup failed.';
        }
    }
}
