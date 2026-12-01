import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { AuthForm } from "@/components/account/AuthForm";
import { useAccountSession } from "./__root";
export const Route = createFileRoute("/auth")({ head: () => ({ meta: [{ title: "Sign in — KasaDoc" }, { name: "description", content: "Sign in or create your KasaDoc clinician account." }, { property: "og:title", content: "Sign in — KasaDoc" }, { property: "og:description", content: "Your KasaDoc clinician account." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }), component: AuthPage });
function AuthPage() { const user = useAccountSession(); const navigate = Route.useNavigate(); useEffect(() => { if (user) void navigate({ to: "/account", replace: true }); }, [user, navigate]); return <AuthForm />; }
