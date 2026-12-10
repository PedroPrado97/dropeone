// E-mail de boas-vindas/agradecimento depois da compra. Feito com tabelas e estilos "inline",
// que é o único jeito de ficar igual no Gmail, Outlook e celular.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function emailObrigado(o: { nome: string; email: string; site: string; valor?: number | null }) {
  const nome = esc(o.nome || "tudo bem");
  const email = esc(o.email);
  const site = o.site;
  const verde = "#3b903e", escuro = "#12312c", claro = "#6dc249";
  const font = "font-family:'General Sans',Arial,Helvetica,sans-serif;";
  const subject = "Bem-vindo ao Drope One! Sua conta está pronta 💚";
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#eef2ee;">
<div style="display:none;max-height:0;overflow:hidden;">Obrigado pela compra! Seu acesso ao Drope One já está liberado.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2ee;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;">
  <tr><td align="center" style="background:${escuro};background-image:linear-gradient(135deg,#12312c 0%,#215733 40%,#3b903e 100%);padding:22px 24px;">
    <img src="${site}/droppex-icon.png" width="44" height="44" alt="" style="display:inline-block;vertical-align:middle;border:0;">
    <span style="${font}display:inline-block;vertical-align:middle;margin-left:10px;color:#ffffff;font-size:26px;font-weight:700;letter-spacing:-0.5px;">Drope One</span>
  </td></tr>
  <tr><td style="padding:36px 28px 8px;${font}color:#0a0f0d;">
    <h1 style="margin:0 0 14px;font-size:30px;line-height:1.2;font-weight:500;">Olá, <strong style="color:${verde};font-weight:700;">${nome}!</strong></h1>
    <p style="margin:0 0 18px;font-size:16px;line-height:1.55;">Obrigado por comprar o <strong>Drope One</strong> na pré-venda. Sua conta já está criada e pronta pra usar. Guarde este e-mail: ele tem seus dados de acesso.</p>
  </td></tr>
  <tr><td style="padding:0 28px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f5f2;border-radius:6px;"><tr><td align="center" style="padding:18px;${font}font-size:16px;color:#0a0f0d;line-height:1.7;">
      Seu login: <strong style="color:${verde};">${email}</strong><br>
      Senha: <strong>a que você criou no cadastro</strong>
    </td></tr></table>
  </td></tr>
  <tr><td align="center" style="padding:24px 28px 6px;">
    <a href="${site}" style="${font}display:inline-block;background:#000000;color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;padding:14px 34px;border-radius:999px;">Entrar no Drope One</a>
  </td></tr>
  <tr><td style="padding:18px 28px 0;${font}font-size:13px;line-height:1.55;color:#5b6660;">
    ${o.valor ? `Valor pago: <strong>${brl(o.valor)}</strong>. ` : ""}Esqueceu a senha? Responda este e-mail que a gente ajuda. Não compartilhe sua senha com ninguém.
  </td></tr>
  <tr><td style="padding:22px 28px 0;"><div style="border-top:1px solid #dfe5df;"></div></td></tr>
  <tr><td align="center" style="padding:20px 28px 6px;${font}font-size:17px;font-weight:700;color:#0a0f0d;">Agradecemos por escolher o Drope One.</td></tr>
  <tr><td align="center" style="padding:4px 0 26px;"><div style="width:64px;border-top:3px solid ${claro};"></div></td></tr>
  <tr><td align="center" style="padding:0 28px 28px;${font}font-size:13px;line-height:1.6;color:#0a0f0d;">
    Em caso de dúvida, fale com a gente pelo e-mail<br>
    <a href="mailto:dropeone@dropestudio.com.br" style="color:${verde};font-weight:700;">dropeone@dropestudio.com.br</a>.
  </td></tr>
  <tr><td align="center" style="background:${escuro};padding:18px 24px;${font}color:#ffffff;">
    <span style="font-size:15px;font-weight:700;">Drope Studio</span>
    <span style="color:${claro};font-size:13px;">&nbsp;·&nbsp;Sua vida organizada.</span>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = `Olá, ${o.nome}!

Obrigado por comprar o Drope One na pré-venda. Sua conta já está criada.

Seu login: ${o.email}
Senha: a que você criou no cadastro

Entrar: ${site}

Agradecemos por escolher o Drope One.
Dúvidas: dropeone@dropestudio.com.br
Drope Studio · Sua vida organizada.`;
  return { subject, html, text };
}
