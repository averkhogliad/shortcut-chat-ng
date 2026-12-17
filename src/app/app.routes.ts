import { Routes } from '@angular/router';
import { HomePageComponent } from './pages/home-page/home-page.component';
import { IsAuthorized } from './security/filters';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    component: HomePageComponent,
  },
  {
    path: 'chat',
    loadComponent: () =>
      import('./pages/chat-page/chat-page.component').then((it) => it.ChatPageComponent),
    canActivate: [IsAuthorized],
    canActivateChild: [IsAuthorized],
    children: [
      {
        path: ':chatId',
        loadComponent: () =>
          import('./pages/chat-page/chat-view-page/chat-view-page.component').then(
            (it) => it.ChatViewPageComponent,
          ),
      },
    ],
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login-page/login-page.component').then((it) => it.LoginPageComponent),
  },
  {
    path: 'test',
    loadComponent: () =>
      import('./pages/test-page/test-page.component').then((it) => it.TestPageComponent),
    canActivate: [IsAuthorized],
  },
  {
    path: 'error/401',
    loadComponent: () =>
      import('./pages/error401/error401.component').then((it) => it.Error401Component),
  },
  {
    path: 'error/403',
    loadComponent: () =>
      import('./pages/error403/error403.component').then((it) => it.Error403Component),
  },
  {
    path: 'error/500',
    loadComponent: () =>
      import('./pages/error500/error500.component').then((it) => it.Error500Component),
  },
  {
    path: '**',
    loadComponent: () =>
      import('./pages/error404/error404.component').then((it) => it.Error404Component),
  },
];
