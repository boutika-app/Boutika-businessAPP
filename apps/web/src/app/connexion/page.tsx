"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function SignInPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  return (
    <main className="reference-login" aria-label="Connexion BOUTIKä">
      <div className="reference-login__frame">
        <img
          className="reference-login__art"
          src="https://raw.githubusercontent.com/boutika-app/Boutika-businessAPP/main/images/mockups/file_000000003684820ea1db226fb461bfc0.png"
          alt="Écran de connexion BOUTIKä"
          fetchPriority="high"
        />
        <form className="reference-login__form" onSubmit={handleSubmit} aria-label="Formulaire de connexion">
          <input
            className="reference-login__username"
            aria-label="Nom d’utilisateur ou Email"
            name="username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
          <input
            className="reference-login__password"
            aria-label="Mot de passe"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <button
            className="reference-login__password-toggle"
            type="button"
            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            onClick={() => setShowPassword((visible) => !visible)}
          />
          <input className="reference-login__remember" type="checkbox" name="remember" aria-label="Se souvenir de moi" defaultChecked />
          <button className="reference-login__submit" type="submit" aria-label="Se connecter" />
          <Link className="reference-login__forgot" href="/connexion" aria-label="Mot de passe oublié" />
          <Link className="reference-login__create" href="/connexion" aria-label="Créer un compte" />
        </form>
      </div>
    </main>
  );
}
