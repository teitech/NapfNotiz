"use server";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { acceptInvitation, createFirstAdmin, hasUsers, setupTokenOk } from "@/lib/accounts";
import { err, parse, str, type State } from "@/lib/form";

const Name = z.string().min(1).max(80);
const Password = z.string().min(12).max(128);

async function credentials(f: FormData) {
  const name = parse(Name, str(f, "name"));
  if (!name) return { state: await err("required") };
  const password = parse(Password, String(f.get("password") ?? ""));
  if (!password) return { state: await err("password") };
  if (password !== String(f.get("password2") ?? "")) return { state: await err("passwordMatch") };
  return { name, password };
}

export async function setupAction(_s: State, f: FormData): Promise<State> {
  const t = await getTranslations("auth");
  if (await hasUsers()) return { error: t("setupDone") };
  if (!setupTokenOk(str(f, "setupToken"))) return { error: t("setupTokenWrong") };
  const email = parse(z.email().max(200), str(f, "email").toLowerCase());
  if (!email) return err("email");
  const c = await credentials(f);
  if ("state" in c) return c.state;
  if (!(await createFirstAdmin({ email, name: c.name, password: c.password }))) return { error: t("setupDone") };
  redirect("/login?neu=1");
}

export async function acceptInviteAction(token: string, _s: State, f: FormData): Promise<State> {
  const t = await getTranslations("auth");
  const c = await credentials(f);
  if ("state" in c) return c.state;
  if (!(await acceptInvitation(String(token), { name: c.name, password: c.password }))) return { error: t("inviteInvalid") };
  redirect("/login?neu=1");
}
