// SOMENTE SERVIDOR. Envio de e-mails pela API da Brevo (a mesma do SMTP do Supabase).
// Variáveis: BREVO_API_KEY (chave de API da Brevo), EMAIL_FROM (remetente verificado), EMAIL_FROM_NAME (opcional).
// Endereço público do site. Ignora "localhost" quando o site está na Vercel (e-mail com localhost não abre a logo nem os links).
export const siteUrl = () => {
  const env = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/$/, ""); const local = !env || /localhost|127\.0\.0\.1/i.test(env);
  if (!local) return env;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return env || "http://localhost:3000";
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
export type Mail = { subject: string; html: string; text: string };

export function buildMail(o: { subject: string; tag: string; title: string; lines?: string[]; body?: string | null; cta: { label: string; url: string }; extra?: { label: string; url: string } }): Mail {
  const base = siteUrl().replace(/\/$/, ""); const body = (o.body ?? "").trim().slice(0, 600);
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f3f3f1;font-family:Arial,Helvetica,sans-serif;color:#111">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f3f1;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:14px;overflow:hidden">
<tr><td align="center" bgcolor="#222222" style="background:#222222;padding:22px 24px"><img src="${base}/logo.png" alt="Recomeçar Church" width="170" style="display:block;margin:0 auto;height:auto;border:0;color:#fff;font-size:20px;font-weight:bold;font-family:Arial,Helvetica,sans-serif"></td></tr>
<tr><td style="padding:8px 24px 0"><span style="display:inline-block;background:#111;color:#fff;font-size:11px;font-weight:bold;letter-spacing:.5px;text-transform:uppercase;padding:3px 9px;border-radius:6px">${esc(o.tag)}</span>
<h1 style="margin:12px 0 6px;font-size:22px;line-height:1.25">${esc(o.title)}</h1></td></tr>
${o.lines?.length ? `<tr><td style="padding:6px 24px"><div style="background:#f3f3f1;border-radius:10px;padding:12px 14px;font-size:14px;line-height:1.7">${o.lines.map(esc).join("<br>")}</div></td></tr>` : ""}
${body ? `<tr><td style="padding:8px 24px;font-size:14px;line-height:1.6;color:#333;white-space:pre-line">${esc(body)}</td></tr>` : ""}
<tr><td style="padding:14px 24px 6px"><a href="${o.cta.url}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 20px;border-radius:10px">${esc(o.cta.label)}</a></td></tr>
${o.extra ? `<tr><td style="padding:4px 24px 6px;font-size:13px"><a href="${o.extra.url}" style="color:#111">${esc(o.extra.label)}</a></td></tr>` : ""}
<tr><td style="padding:18px 24px 22px;font-size:12px;color:#777;line-height:1.5">Você recebe este e-mail por fazer parte da Recomeçar Church. Para parar de receber, desmarque a opção de e-mails em Perfil, no portal.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [o.title, ...(o.lines ?? []), body, `${o.cta.label}: ${o.cta.url}`, o.extra ? `${o.extra.label}: ${o.extra.url}` : "", "", "Para parar de receber, desmarque a opção de e-mails em Perfil, no portal."].filter((x) => x !== undefined).join("\n");
  return { subject: o.subject, html, text };
}

// Envia um e-mail separado para cada endereço (ninguém vê os endereços dos outros). Sem configuração, não envia e avisa.
export async function sendBulk(addresses: string[], mail: Mail): Promise<{ sent: number; failed: number; skipped?: string }> {
  const key = process.env.BREVO_API_KEY; const from = process.env.EMAIL_FROM;
  if (!key || !from) return { sent: 0, failed: 0, skipped: "E-mail não configurado (BREVO_API_KEY e EMAIL_FROM)." };
  const list = [...new Set(addresses.map((a) => a.trim().toLowerCase()).filter((a) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a)))];
  let sent = 0, failed = 0;
  for (let i = 0; i < list.length; i += 25) {
    const res = await Promise.allSettled(list.slice(i, i + 25).map(async (to) => {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ sender: { email: from, name: process.env.EMAIL_FROM_NAME || "Recomeçar Church" }, to: [{ email: to }], subject: mail.subject, htmlContent: mail.html, textContent: mail.text }) });
      if (!r.ok) throw new Error(`${r.status} ${await r.text().catch(() => "")}`);
    }));
    res.forEach((x) => { if (x.status === "fulfilled") sent++; else { failed++; console.error("brevo:", (x as PromiseRejectedResult).reason?.message); } });
  }
  return { sent, failed };
}
