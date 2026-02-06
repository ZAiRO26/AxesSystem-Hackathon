import React from 'react';
import DashboardLayout from './containers/DashboardLayout';

import { useState, useEffect } from 'react';

function App() {
  const [darkMode, setDarkMode] = useState(true);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const toggleTheme = () => setDarkMode(!darkMode);

  return <DashboardLayout darkMode={darkMode} toggleTheme={toggleTheme} />;
}

export default App;
