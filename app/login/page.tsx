import { Suspense } from "react";
import LoginForm from "@/components/auth/LoginForm";
export const metadata = { title: "Log in" };
export default function Page() {
  return <Suspense><LoginForm /></Suspense>;
}