// Simple Phone OTP auth flows using Firebase Auth (compat)
(function(){
  const $ = (id) => document.getElementById(id);

  function setLoggedInUI(user){
    const phone = user?.phoneNumber || 'Unknown';
    const el = $('authStatus');
    if (el) el.textContent = `Logged in: ${phone}`;
    const logoutBtn = $('logoutBtn');
    if (logoutBtn) logoutBtn.style.display = 'inline-block';
    const authPanel = $('authPanel');
    if (authPanel) authPanel.style.display = 'none';
  }

  function setLoggedOutUI(){
    const el = $('authStatus');
    if (el) el.textContent = 'Not logged in';
    const logoutBtn = $('logoutBtn');
    if (logoutBtn) logoutBtn.style.display = 'none';
    const authPanel = $('authPanel');
    if (authPanel) authPanel.style.display = 'block';
  }

  // reCAPTCHA verifier (invisible)
  let recaptchaVerifier = null;
  let recaptchaWidgetId = null;
  function ensureRecaptcha(){
    if (recaptchaVerifier) return recaptchaVerifier;
    // eslint-disable-next-line no-undef
    recaptchaVerifier = new firebase.auth.RecaptchaVerifier('recaptcha-container', { size: 'invisible' });
    try {
      recaptchaVerifier.render().then(function(widgetId){
        recaptchaWidgetId = widgetId;
      });
    } catch(_) {}
    // also expose globally for debugging
    window.recaptchaVerifier = recaptchaVerifier;
    return recaptchaVerifier;
  }

  async function sendOtp(){
    const phone = $('phoneInput')?.value;
    if (!phone) return alert('Enter phone (with country code), e.g. +91XXXXXXXXXX');
    try{
      const verifier = ensureRecaptcha();
      // Reset reCAPTCHA if it was previously solved/expired
      if (window.grecaptcha && recaptchaWidgetId !== null) {
        try { window.grecaptcha.reset(recaptchaWidgetId); } catch(_) {}
      }
      const confirmation = await window.firebaseAuth.signInWithPhoneNumber(phone, verifier);
      window._otpConfirmation = confirmation;
      alert('OTP sent. Check your phone.');
    }catch(e){
      console.error(e);
      alert('Failed to send OTP: ' + (e && e.message ? e.message : e));
    }
  }

  async function verifyOtp(){
    const code = $('otpInput')?.value;
    if (!code) return alert('Enter the 6-digit OTP');
    try{
      const result = await window._otpConfirmation.confirm(code);
      setLoggedInUI(result.user);
    }catch(e){
      console.error(e);
      alert('Invalid OTP: ' + e.message);
    }
  }

  async function logout(){
    await window.firebaseAuth.signOut();
    try { window.location.href = 'login.html'; } catch(_) {}
  }

  // Email/password sign in
  async function emailSignIn(){
    const email = document.getElementById('emailInput')?.value;
    const password = document.getElementById('passwordInput')?.value;
    if (!email || !password) return alert('Enter email and password');
    try{
      await window.firebaseAuth.signInWithEmailAndPassword(email, password);
      window.location.href = 'index.html';
    }catch(e){
      alert(e.message || e);
    }
  }

  // Email/password signup
  async function emailSignUp(){
    const email = document.getElementById('suEmailInput')?.value;
    const password = document.getElementById('suPasswordInput')?.value;
    if (!email || !password) return alert('Enter email and password');
    try{
      await window.firebaseAuth.createUserWithEmailAndPassword(email, password);
      window.location.href = 'index.html';
    }catch(e){
      alert(e.message || e);
    }
  }

  // Attach listeners
  $('sendOtpBtn')?.addEventListener('click', sendOtp);
  $('verifyOtpBtn')?.addEventListener('click', verifyOtp);
  $('logoutBtn')?.addEventListener('click', logout);
  document.getElementById('quickLogout')?.addEventListener('click', logout);
  $('signInBtn')?.addEventListener('click', emailSignIn);
  $('signUpBtn')?.addEventListener('click', emailSignUp);
  document.getElementById('togglePw')?.addEventListener('click', function(){
    const input = document.getElementById('passwordInput');
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
  });
  document.getElementById('togglePwSu')?.addEventListener('click', function(){
    const input = document.getElementById('suPasswordInput');
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    this.textContent = input.type === 'password' ? 'Show' : 'Hide';
  });
  document.getElementById('togglePwSu2')?.addEventListener('click', function(){
    const input = document.getElementById('suPasswordConfirmInput');
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    this.textContent = input.type === 'password' ? 'Show' : 'Hide';
  });

  // Auth state
  window.firebaseAuth.onAuthStateChanged((user) => {
    if (user) setLoggedInUI(user); else setLoggedOutUI();
    window.currentUser = user || null;
  });
})();


