// src/components/DashboardPage.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';

const DashboardPage = ({ setIsAuthenticated }) => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('authToken'); // Clear token
    setIsAuthenticated(false); // Update auth state in App.jsx
    navigate('/dashboard'); // Redirect to home or login page
  };

  return (
    <div className="dashboard-container">
      <h2>Welcome to the Dashboard!</h2>
      <p>This is a protected page. Only authenticated users can see this content.</p>
      {/* You can start building your dashboard features here */}
      <button onClick={handleLogout}>Logout</button>
    </div>
  );
};

export default DashboardPage;