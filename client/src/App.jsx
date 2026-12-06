import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMe } from './store/authSlice.js';
import Login from './components/Login.jsx';
import Layout from './components/Layout.jsx';

export default function App() {
  const dispatch = useDispatch();
  const { user, booted } = useSelector((s) => s.auth);

  useEffect(() => {
    if (localStorage.getItem('token')) dispatch(fetchMe());
    else dispatch({ type: 'auth/me/rejected' }); // mark booted with no token
  }, [dispatch]);

  if (!booted && localStorage.getItem('token')) {
    return (
      <div className="flex h-screen items-center justify-center text-slate-500">
        Loading…
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        path="/*"
        element={user ? <Layout /> : <Navigate to="/login" replace />}
      />
    </Routes>
  );
}
