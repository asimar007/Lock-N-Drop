import React from "react";
import { ArrowLeft } from "lucide-react";

export const NotFound: React.FC = () => (
  <main className="grid min-h-dvh place-items-center p-4">
    <div className="landscape" aria-hidden="true" />
    <div className="panel enter w-full max-w-md text-center">
      <img src="/folder.svg" alt="" width="112" height="84" className="pixel-art mx-auto mt-4" />
      <p className="mt-4 font-mono text-accent">404</p>
      <h1 className="heading mt-2">Page not found</h1>
      <p className="mt-3 text-sm text-muted">Check the link or start a new transfer.</p>
      <a href="/" className="primary mt-6 mb-3">
        <ArrowLeft size={18} /> Return home
      </a>
    </div>
  </main>
);
