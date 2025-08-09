// src/App.jsx
import React, { useState, useRef, useEffect } from 'react'; // ADDED useEffect
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import './index.css';
import { useTranslation } from 'react-i18next';
import Select from 'react-select';
import { VolumeX, Volume2 } from 'lucide-react';
import LiveKitModal from './components/LiveKitModal';

import LoginPage from './components/LoginPage';
import DashboardPage from './components/DashboardPage';

// =========================================================================
// Define HeroSection component OUTSIDE of the App component (CORRECT LOCATION)
// =========================================================================
function HeroSection({ t, handleSupportClick }) {
    // ... (HeroSection code - no changes needed here for routing)
    const videoRef = useRef(null);
    const [isMuted, setIsMuted] = useState(true);

    const toggleMute = () => {
        if (videoRef.current) {
            if (isMuted) {
                videoRef.current.muted = false;
                videoRef.current.play();
                setIsMuted(false);
            } else {
                videoRef.current.muted = true;
                videoRef.current.pause();
                setIsMuted(true);
            }
        }
    };

    return (
        <section className="hero-section">
            <div className="container">
                <div className="hero-content">
                    <h2>{t('hero_title')}</h2>
                    <p>{t('hero_description')}</p>
                    <button className="cta-button primary" onClick={handleSupportClick}>
                        {t('cta_experience_now')}
                    </button>
                </div>
                <div className="hero-image" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', position: 'relative' }}>
                    <video
                        ref={videoRef}
                        src="/Avatar.mp4"
                        poster="/ai-pizza-avatar.jpg"
                        alt="AI Receptionist Video"
                        loop
                        muted={isMuted}
                        playsInline
                        style={{
                            maxWidth: '100%',
                            width: '300px',
                            height: '300px',
                            objectFit: 'cover',
                            borderRadius: '50%',
                            display: 'block',
                            margin: '0 auto'
                        }}
                    >
                        Your browser does not support the video tag.
                    </video>
                    <button
                        onClick={toggleMute}
                        style={{
                            position: 'absolute',
                            bottom: '10%',
                            right: '32%',
                            transform: 'translate(50%, 50%)',
                            backgroundColor: 'rgba(0,0,0,0.6)',
                            color: 'white',
                            border: '2px solid white',
                            borderRadius: '50%',
                            width: '40px',
                            height: '40px',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            cursor: 'pointer',
                            fontSize: '20px',
                            zIndex: 11,
                            boxShadow: '0 2px 5px rgba(0,0,0,0.3)'
                        }}
                        aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                    >
                        {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
                    </button>
                </div>
            </div>
        </section>
    );
}
// =========================================================================

function App() {
  const [showSupport, setShowSupport] = useState(false);
  const { t, i18n } = useTranslation();

  // --- ADDED: State for authentication and useEffect to check it ---
  const [isAuthenticated, setIsAuthenticated] = useState(false); // Initial state
  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (token) {
      // In a real app, you'd validate this token (e.g., check expiry)
      setIsAuthenticated(true);
    }
  }, []);
  // --- END ADDED ---

  const changeLanguage = (lng) => {
      i18n.changeLanguage(lng);
  };

  const languageOptions = [
      {
          value: 'en',
          label: (
              <div className="flex items-center gap-2">
                  <span className="fi fi-gb language-flag"></span>
                  <span>English</span>
              </div>
          ),
      },
      {
          value: 'es',
          label: (
              <div className="flex items-center gap-2">
                  <span className="fi fi-es language-flag"></span>
                  <span>Español</span>
              </div>
          ),
      },
  ];

  const currentLanguageOption = languageOptions.find(option => option.value === i18n.language);

  const handleLanguageChange = (selectedOption) => {
      if (selectedOption) {
          i18n.changeLanguage(selectedOption.value);
      }
  };

  const handleSupportClick = () => {
    setShowSupport(true);
  };

  // --- ADDED: ProtectedRoute Component ---
  const ProtectedRoute = ({ children }) => {
    // --- TEMPORARY BYPASS FOR DEVELOPMENT ---
    console.log("ProtectedRoute: Bypassing authentication for development.");
    return children;

    // --- ORIGINAL CODE (UNCOMMENT FOR PRODUCTION/AUTHENTICATION) ---
    // if (!isAuthenticated) {
    //   console.log("ProtectedRoute: Not authenticated, redirecting to login.");
    //   return <Navigate to="/login" replace />;
    // }
    // console.log("ProtectedRoute: Authenticated, rendering children.");
    // return children;
  };
  // --- END ADDED ---

  return (
      <Router> {/* WRAP EVERYTHING IN <Router> */}
          <header className="header">
              <div className="container">
                  <h1 className="logo">AI Pizza Service</h1>
                  <nav className="main-nav">
                      <ul>
                          <li><a href="#about">{t('nav_about_us')}</a></li>
                          <li><a href="#how-it-works">{t('nav_how_it_works')}</a></li>
                          <li><a href="#pricing">{t('nav_pricing')}</a></li>
                          <li><a href="#contact">{t('nav_contact')}</a></li>
                          {/* Use Link component for internal navigation */}
                          <li><Link to="/login">{t('nav_login')}</Link></li> {/* CHANGED FROM <a> TO <Link> */}
                          {isAuthenticated && <li><Link to="/dashboard">Dashboard</Link></li>} {/* ADDED Dashboard link */}
                      </ul>
                  </nav>
                  <div className="header-separator"></div>
                  <div className="language-switcher-container">
                      <label htmlFor="language-select" className="language-label">{t('language_switcher')}</label>
                      <Select
                          id="language-select"
                          options={languageOptions}
                          value={currentLanguageOption}
                          onChange={handleLanguageChange}
                          isSearchable={false}
                          classNamePrefix="react-select"
                          styles={{
                              control: (base) => ({
                                  ...base,
                                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                  borderColor: 'rgba(255, 255, 255, 0.3)',
                                  color: 'var(--white)',
                                  borderRadius: '5px',
                                  boxShadow: 'none',
                                  cursor: 'pointer',
                                  minHeight: '40px',
                                  '&:hover': {
                                      borderColor: 'var(--primary-color)',
                                      backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                  },
                              }),
                              singleValue: (base) => ({
                                  ...base,
                                  color: 'var(--white)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                              }),
                              menu: (base) => ({
                                  ...base,
                                  backgroundColor: 'var(--secondary-color)',
                                  borderColor: 'var(--border-color)',
                                  boxShadow: 'var(--shadow)',
                                  marginTop: '8px',
                                  borderRadius: '5px',
                              }),
                              option: (base, state) => ({
                                  ...base,
                                  backgroundColor: state.isSelected ? 'var(--primary-color)' : (state.isFocused ? 'rgba(255, 255, 255, 0.1)' : 'var(--secondary-color)'),
                                  color: 'var(--white)',
                                  '&:active': {
                                      backgroundColor: 'var(--primary-color)',
                                  },
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  padding: '10px 12px',
                              }),
                              indicatorSeparator: (base) => ({
                                  ...base,
                                  display: 'none',
                              }),
                              dropdownIndicator: (base) => ({
                                  ...base,
                                  color: 'var(--white)',
                                  '&:hover': {
                                      color: 'var(--primary-color)',
                                  },
                              }),
                          }}
                      />
                  </div>
              </div>
          </header>

          {/* Define your routes within <Routes> */}
          <Routes>
              {/* Home page route */}
              <Route path="/" element={
                  <>
                      {/* Render the HeroSection component here */}
                      <HeroSection t={t} handleSupportClick={handleSupportClick} />

                      <section id="about" className="section about-section">
                          <div className="container">
                              <h3>{t('about_section_title')}</h3>
                              <p>{t('about_section_description')}</p>
                              <div className="features">
                                  <div className="feature-item">
                                      <h4>{t('feature_24_7_availability_title')}</h4>
                                      <p>{t('feature_24_7_availability_description')}</p>
                                  </div>
                                  <div className="feature-item">
                                      <h4>{t('feature_multilingual_support_title')}</h4>
                                      <p>{t('feature_multilingual_support_description')}</p>
                                  </div>
                                  <div className="feature-item">
                                      <h4>{t('feature_order_accuracy_title')}</h4>
                                      <p>{t('feature_order_accuracy_description')}</p>
                                  </div>
                              </div>
                          </div>
                      </section>

                      <section id="how-it-works" className="section how-it-works-section">
                          <div className="container">
                              <h3>{t('how_it_works_title')}</h3>
                              <div className="steps">
                                  <div className="step-item">
                                      <h4>{t('step_1_title')}</h4>
                                      <p>{t('step_1_description')}</p>
                                  </div>
                                  <div className="step-item">
                                      <h4>{t('step_2_title')}</h4>
                                      <p>{t('step_2_description')}</p>
                                  </div>
                                  <div className="step-item">
                                      <h4>{t('step_3_title')}</h4>
                                      <p>{t('step_3_description')}</p>
                                  </div>
                                  <div className="step-item">
                                      <h4>{t('step_4_title')}</h4>
                                      <p>{t('step_4_description')}</p>
                                  </div>
                              </div>
                              <p>{t('how_it_works_cta')}</p>
                          </div>
                      </section>

                      <footer className="footer">
                          <div className="container">
                              <p>{t('footer_copyright')}</p>
                              <div className="footer-links">
                                  <a href="#">{t('footer_privacy_policy')}</a>
                                  <a href="#">{t('footer_terms_of_service')}</a>
                              </div>
                          </div>
                      </footer>
                  </>
              } />

              {/* Login Page Route */}
              <Route path="/login" element={<LoginPage setIsAuthenticated={setIsAuthenticated} />} />

              {/* Protected Dashboard Route */}
              <Route
                  path="/dashboard"
                  element={
                      <ProtectedRoute> {/* Pass children directly to ProtectedRoute */}
                          <DashboardPage setIsAuthenticated={setIsAuthenticated} />
                      </ProtectedRoute>
                  }
              />

              {/* Optional: 404 Not Found Route */}
              <Route path="*" element={<div>404 - Page Not Found</div>} />

          </Routes>
          {/* Conditionally render the LiveKitModal outside of Routes if it's a modal overlay */}
          {showSupport && <LiveKitModal setShowSupport={setShowSupport} selectedLanguage={i18n.language} />} {/* Pass selectedLanguage */}
      </Router> // END OF <Router>
  );
}

export default App;

// // src/App.jsx
// import { useState } from 'react'; // Removed useEffect, useRef as they are not used here anymore
// import './index.css';
// import { useTranslation } from 'react-i18next';
// import Select from 'react-select';
// // Import the LiveKitModal component
// import LiveKitModal from './components/LiveKitModal'; // Adjust path if necessary

// function App() {
//   const [showSupport, setShowSupport] = useState(false);
//   const { t, i18n } = useTranslation();

//   // Function to change language
//   const changeLanguage = (lng) => {
//       i18n.changeLanguage(lng);
//   };

//   // Define options for react-select
//   const languageOptions = [
//       {
//           value: 'en',
//           label: (
//               <div className="flex items-center gap-2">
//                   <span className="fi fi-gb language-flag"></span>
//                   <span>English</span>
//               </div>
//           ),
//       },
//       {
//           value: 'es',
//           label: (
//               <div className="flex items-center gap-2">
//                   <span className="fi fi-es language-flag"></span>
//                   <span>Español</span>
//               </div>
//           ),
//       },
//   ];

//   // Find the currently selected option for react-select
//   const currentLanguageOption = languageOptions.find(option => option.value === i18n.language);

//   // Function to handle language change from react-select
//   const handleLanguageChange = (selectedOption) => {
//       if (selectedOption) {
//           i18n.changeLanguage(selectedOption.value);
//       }
//   };

//   const handleSupportClick = () => {
//     setShowSupport(true);
//   };

//   return (
//       <>
//           <header className="header">
//               <div className="container">
//                   <h1 className="logo">AI Pizza Service</h1>
//                   <nav className="main-nav">
//                       <ul>
//                           <li><a href="#about">{t('nav_about_us')}</a></li>
//                           <li><a href="#how-it-works">{t('nav_how_it_works')}</a></li>
//                           <li><a href="#pricing">{t('nav_pricing')}</a></li>
//                           <li><a href="#contact">{t('nav_contact')}</a></li>
//                       </ul>
//                   </nav>
//                   {/* The separator div */}
//                   <div className="header-separator"></div>

//                   {/* The language switcher and CTA button container */}
//                   <div className="language-switcher-container">
//                       <label htmlFor="language-select" className="language-label">{t('language_switcher')}</label>

//                       {/* React-Select Component */}
//                       <Select
//                           id="language-select" // Use an ID for the label
//                           options={languageOptions}
//                           value={currentLanguageOption}
//                           onChange={handleLanguageChange}
//                           isSearchable={false} // No search functionality needed for language
//                           classNamePrefix="react-select" // Applies classes like react-select__control
//                           // Custom styles for react-select to match your header theme
//                           // These can be moved to CSS if preferred, but shown here for clarity
//                           styles={{
//                               control: (base) => ({
//                                   ...base,
//                                   backgroundColor: 'rgba(255, 255, 255, 0.1)',
//                                   borderColor: 'rgba(255, 255, 255, 0.3)',
//                                   color: 'var(--white)',
//                                   borderRadius: '5px',
//                                   boxShadow: 'none',
//                                   cursor: 'pointer',
//                                   minHeight: '40px',
//                                   '&:hover': {
//                                       borderColor: 'var(--primary-color)',
//                                       backgroundColor: 'rgba(255, 255, 255, 0.2)',
//                                   },
//                               }),
//                               singleValue: (base) => ({
//                                   ...base,
//                                   color: 'var(--white)',
//                                   display: 'flex',
//                                   alignItems: 'center',
//                                   gap: '8px',
//                               }),
//                               menu: (base) => ({
//                                   ...base,
//                                   backgroundColor: 'var(--secondary-color)',
//                                   borderColor: 'var(--border-color)',
//                                   boxShadow: 'var(--shadow)',
//                                   marginTop: '8px',
//                                   borderRadius: '5px',
//                               }),
//                               option: (base, state) => ({
//                                   ...base,
//                                   backgroundColor: state.isSelected ? 'var(--primary-color)' : (state.isFocused ? 'rgba(255, 255, 255, 0.1)' : 'var(--secondary-color)'),
//                                   color: 'var(--white)',
//                                   '&:active': {
//                                       backgroundColor: 'var(--primary-color)',
//                                   },
//                                   display: 'flex',
//                                   alignItems: 'center',
//                                   gap: '8px',
//                                   padding: '10px 12px',
//                               }),
//                               indicatorSeparator: (base) => ({
//                                   ...base,
//                                   display: 'none', // Hide the separator between dropdown indicator and control
//                               }),
//                               dropdownIndicator: (base) => ({
//                                   ...base,
//                                   color: 'var(--white)', // Color of the dropdown arrow
//                                   '&:hover': {
//                                       color: 'var(--primary-color)',
//                                   },
//                               }),
//                           }}
//                       />
//                   </div>
//               </div>
//           </header>

//           <section className="hero-section">
//               <div className="container">
//                   <div className="hero-content" >
//                       <h2>{t('hero_title')}</h2>
//                       <p>{t('hero_description')}</p>
//                       <button className="cta-button primary" onClick={handleSupportClick}>
//                           {t('cta_experience_now')}
//                       </button>
//                   </div>
//                   <div className="hero-image">
//                       <img src="/ai-pizza-avatar.jpg" alt="AI Receptionist Illustration" />
//                   </div>
//               </div>
//           </section>
//           {/* <section className="hero-section">
//               <div className="container">
//                   <div className="hero-content" >
//                       <h2>{t('hero_title')}</h2>
//                       <p>{t('hero_description')}</p>
                      
//                       <button className="cta-button primary" onClick={handleSupportClick}>
//                           {t('cta_experience_now')}
//                       </button>
//                   </div>
//                   <div className="hero-image">
//                       <video src="/Avatar.mp4" alt="AI Receptionist Video" autoPlay unmuted playsInline>
//                           Your browser does not support the video tag.
//                       </video>
//                   </div>
//               </div>
//           </section> */}
          
//           <section id="about" className="section about-section">
//               <div className="container">
//                   <h3>{t('about_section_title')}</h3>
//                   <p>{t('about_section_description')}</p>
//                   <div className="features">
//                       <div className="feature-item">
//                           <h4>{t('feature_24_7_availability_title')}</h4>
//                           <p>{t('feature_24_7_availability_description')}</p>
//                       </div>
//                       <div className="feature-item">
//                           <h4>{t('feature_multilingual_support_title')}</h4>
//                           <p>{t('feature_multilingual_support_description')}</p>
//                       </div>
//                       <div className="feature-item">
//                           <h4>{t('feature_order_accuracy_title')}</h4>
//                           <p>{t('feature_order_accuracy_description')}</p>
//                       </div>
//                   </div>
//               </div>
//           </section>

//           <section id="how-it-works" className="section how-it-works-section">
//               <div className="container">
//                   <h3>{t('how_it_works_title')}</h3>
//                   <div className="steps">
//                       <div className="step-item">
//                           <h4>{t('step_1_title')}</h4>
//                           <p>{t('step_1_description')}</p>
//                       </div>
//                       <div className="step-item">
//                           <h4>{t('step_2_title')}</h4>
//                           <p>{t('step_2_description')}</p>
//                       </div>
//                       <div className="step-item">
//                           <h4>{t('step_3_title')}</h4>
//                           <p>{t('step_3_description')}</p>
//                       </div>
//                       <div className="step-item">
//                           <h4>{t('step_4_title')}</h4>
//                           <p>{t('step_4_description')}</p>
//                       </div>
//                   </div>
//                   <p>{t('how_it_works_cta')}</p>
//               </div>
//           </section>

//           <footer className="footer">
//               <div className="container">
//                   <p>{t('footer_copyright')}</p>
//                   <div className="footer-links">
//                       <a href="#">{t('footer_privacy_policy')}</a>
//                       <a href="#">{t('footer_terms_of_service')}</a>
//                   </div>
//               </div>
//           </footer>

//           {/* Conditionally render the LiveKitModal */}
//           {showSupport && <LiveKitModal setShowSupport={setShowSupport} />}
//       </>
//   );
// }

// export default App;

