import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { RouterModule, Routes } from '@angular/router';
import { NgChartsModule } from 'ng2-charts';
import 'chart.js/auto';

import { AppComponent } from './app.component';
import { BoardComponent } from './board/board.component';
import { LoginComponent } from './login/login.component';
import { SignupComponent } from './signup/signup.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { AddTaskModalComponent } from './board/modals/add-task-modal.component';
import { EditColumnModalComponent } from './board/modals/edit-column-modal.component';
import { DeleteConfirmModalComponent } from './board/modals/delete-confirm-modal.component';
import { EditProfileModalComponent } from './board/modals/edit-profile-modal.component';

import { AngularFireModule } from '@angular/fire/compat';
import { AngularFireAuthModule } from '@angular/fire/compat/auth';
import { environment } from '../environments/environment';
const routes: Routes = [
    { path: '', redirectTo: 'login', pathMatch: 'full' },
    { path: 'login', component: LoginComponent },
    { path: 'signup', component: SignupComponent },
    { path: 'board', component: BoardComponent },
    { path: 'dashboard', component: DashboardComponent }
];

@NgModule({
    declarations: [
        AppComponent,
        BoardComponent,
        LoginComponent,
        SignupComponent,
        DashboardComponent,
        AddTaskModalComponent,
        EditColumnModalComponent,
        DeleteConfirmModalComponent,
        EditProfileModalComponent
    ],
    imports: [
        BrowserModule,
        FormsModule,
        HttpClientModule,
        DragDropModule,
        NgChartsModule,
        RouterModule.forRoot(routes),
        AngularFireModule.initializeApp(environment.firebase),
        AngularFireAuthModule
    ],
    
    providers: [],
    bootstrap: [AppComponent]
})
export class AppModule { }
