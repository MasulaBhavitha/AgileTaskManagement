import { Injectable } from '@angular/core';
import { AngularFireAuth } from '@angular/fire/compat/auth';
import firebase from 'firebase/compat/app';

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    constructor(private afAuth: AngularFireAuth) {}

    googleSignIn() {
        const provider = new firebase.auth.GoogleAuthProvider();
        return this.afAuth.signInWithPopup(provider);
    }

    async getGoogleEmailForSignup(): Promise<string> {
        const provider = new firebase.auth.GoogleAuthProvider();
        const result = await this.afAuth.signInWithPopup(provider);
        const email = result.user?.email ?? '';
        await this.afAuth.signOut();
        if (!email) {
            throw new Error('No email returned from Google account.');
        }
        return email;
    }

    async emailSignup(email: string, password: string, username: string) {
        const cred = await this.afAuth.createUserWithEmailAndPassword(email, password);
        if (cred.user) {
            await cred.user.updateProfile({ displayName: username });
        }
    }

    emailLogin(email: string, password: string) {
        return this.afAuth.signInWithEmailAndPassword(email, password);
    }

    forgotPassword(email: string) {
        return this.afAuth.sendPasswordResetEmail(email);
    }

    logout() {
        return this.afAuth.signOut();
    }
}
