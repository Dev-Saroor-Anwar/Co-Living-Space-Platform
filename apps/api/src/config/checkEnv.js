// Fails fast in production when settings that keep the app secure are missing,
// instead of silently falling back to development defaults.
export function checkProductionEnv(env = process.env) {
  if (env.NODE_ENV !== "production") return [];

  const problems = [];
  const secret = env.JWT_SECRET || "";
  if (secret.length < 32 || /change|secret|dev_fallback/i.test(secret)) {
    problems.push("JWT_SECRET must be a random value of at least 32 characters");
  }
  const documentKey = env.DOCUMENT_KEY || "";
  if (documentKey.length < 32 || /change|secret|dev_fallback/i.test(documentKey)) {
    problems.push("DOCUMENT_KEY must be a random value of at least 32 characters (it encrypts ID documents)");
  }
  if (!env.DATABASE_URL) problems.push("DATABASE_URL is required");
  if (!env.CLIENT_URL) problems.push("CLIENT_URL is required (the web app's address, for CORS and email links)");
  if (!env.BREVO_API_KEY) problems.push("BREVO_API_KEY is required to send verification emails");
  if (!env.MAIL_FROM_EMAIL) problems.push("MAIL_FROM_EMAIL is required (a sender verified in Brevo)");
  return problems;
}
