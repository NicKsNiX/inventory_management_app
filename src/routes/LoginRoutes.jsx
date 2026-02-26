import { lazy } from 'react';

// project-imports
import AuthLayout from 'layout/Auth';
import Loadable from 'components/Loadable';

// render - login
const AuthLogin = Loadable(lazy(() => import('pages/auth/login')));
const AuthRegister = Loadable(lazy(() => import('pages/auth/register')));

// ==============================|| AUTH ROUTES ||============================== //

const LoginRoutes = {
  path: '/',
  element: <AuthLayout />,   // ถ้ามี layout สำหรับ auth
  children: [
    {
      index: true,             // / → login
      element: <AuthLogin />
    },
    {
      path: 'login',           // /login → login
      element: <AuthLogin />
    },
    {
      path: 'register',        // /register → register
      element: <AuthRegister />
    }
  ]
};


export default LoginRoutes;
