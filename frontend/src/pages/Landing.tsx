// frontend/src/pages/Landing.tsx
import React, { useEffect, useState, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { jwtDecode } from 'jwt-decode';
import './landing.css';

type GoogleJWT = { email?: string; name?: string; picture?: string; sub: string };

export default function Landing() {
  const navigate = useNavigate();
  const [gisReady, setGisReady] = useState(false); // render Google button only after GIS is disabled

  // Stop Google One Tap auto-selection & any pending UI before rendering the button
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const g = (window as any).google;
        if (g?.accounts?.id) {
          g.accounts.id.disableAutoSelect?.();
          g.accounts.id.cancel?.();
        }
      } finally {
        setGisReady(true);
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const onGoogleSuccess = (cred: any) => {
    try {
      const token = cred?.credential as string;
      const user = jwtDecode<GoogleJWT>(token);
      localStorage.setItem(
        'jarvis-user',
        JSON.stringify({
          uid: user.sub,
          displayName: user.name,
          email: user.email,
          photoURL: user.picture,
          idToken: token,
        })
      );
      navigate('/chat');
    } catch {
      alert('⚠️ Failed to parse Google token.');
    }
  };

  const onGoogleError = () => {
    alert('❌ Google sign-in failed. Please try again.');
  };

  const continueAsGuest = () => {
    // 🔄 Start a brand-new guest session (no previous chats)
    localStorage.removeItem('jarvis-user');        // ensure no signed-in user
    localStorage.removeItem('jarvis-chat:guest');  // wipe old guest history
    navigate('/chat');
  };

  return (
    <div className="landing">
      <header className="landing-hero">
        <h1>🤖 Jarvis — Document Q&A</h1>
        <p>
          Upload PDFs, DOCX, and PPTX — Jarvis stores embeddings in Pinecone and uses a local LLM
          (Ollama) to answer your questions using retrieval-augmented generation.
        </p>

        <div className="landing-actions">
          {/* Continue without sign-in — starts fresh guest session */}
          <button className="btn primary" onClick={continueAsGuest}>
            Continue without sign in
          </button>

          {/* Explicit Google Sign-In (wrapped defensively so errors don't blank the page) */}
          <div style={{ display: 'inline-block' }}>
            {gisReady && (
              <Suspense fallback={<div>Loading sign-in…</div>}>
                <GoogleLogin onSuccess={onGoogleSuccess} onError={onGoogleError} />
              </Suspense>
            )}
          </div>
        </div>
      </header>

      <section className="landing-section">
        <h2>How it works</h2>
        <ol>
          <li>
            Go to <strong>Upload</strong> and add your documents.
          </li>
          <li>Jarvis embeds your content into a vector database (Pinecone).</li>
          <li>
            Ask in <strong>Chat</strong> — get streaming answers with document-backed context.
          </li>
        </ol>
      </section>

      <footer className="landing-footer">
        <span>
          Made with ❤️ using React, Express, Pinecone &amp; Ollama. <br />
          Created by <strong>Mokshada</strong> — MCA, Computer Science Department.
        </span>
      </footer>
    </div>
  );
}
