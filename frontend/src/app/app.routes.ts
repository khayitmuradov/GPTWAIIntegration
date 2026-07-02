import { Routes } from '@angular/router';
import { MainLayout } from './shared/layouts/main-layout/main-layout';

export const routes: Routes = [
  {
    path: '',
    component: MainLayout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'create-post' },
      {
        path: 'create-post',
        title: 'Create Post · AI Workspace',
        loadComponent: () => import('./features/workspace/workspace').then((m) => m.Workspace),
      },
      {
        path: 'activate-plus',
        title: 'Activate+ · AI Workspace',
        loadComponent: () =>
          import('./features/activate-plus/activate-plus').then((m) => m.ActivatePlus),
      },
      {
        path: 'compare',
        title: 'Compare · AI Workspace',
        loadComponent: () => import('./features/compare/compare').then((m) => m.Compare),
      },
      {
        path: 'history',
        title: 'History · AI Workspace',
        loadComponent: () => import('./features/history/history').then((m) => m.History),
      },
      {
        path: 'social-posts',
        title: 'Social Posts · AI Workspace',
        loadComponent: () =>
          import('./features/social-posts/social-posts').then((m) => m.SocialPosts),
      },
      {
        path: 'social-posts/:id',
        title: 'Post Details · AI Workspace',
        loadComponent: () =>
          import('./features/social-posts/post-details/post-details').then((m) => m.PostDetails),
      },
      {
        path: 'videos/:id',
        title: 'Video Details · AI Workspace',
        loadComponent: () =>
          import('./features/social-posts/video-details/video-details').then((m) => m.VideoDetails),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
