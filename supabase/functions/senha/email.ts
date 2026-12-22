// E-mail com o código de 6 números, no mesmo visual dos e-mails da compra.
// "trocar" = esqueci minha senha; "recuperar" = confirmar o e-mail de recuperação de quem entra só com usuário.
export function emailCodigo(o: { code: string; minutos: number; tipo: "trocar" | "recuperar" }) {
  const troca = o.tipo === "trocar";
  const titulo = troca ? "Vamos trocar sua senha." : "Falta pouco.";
  const frase = troca ? "Segue o código para criar uma senha nova no" : "Segue o código para confirmar este e-mail como o seu e-mail de recuperação no";
  const aviso = troca ? "Se não foi você que pediu, é só ignorar: sua senha continua a mesma." : "Se não foi você que pediu, é só ignorar este e-mail.";
  const verde = "#3b903e", escuro = "#12312c", claro = "#6dc249";
  const font = "font-family:'General Sans',Arial,Helvetica,sans-serif;";
  const site = "https://one.dropestudio.com.br";
  const subject = `${o.code} é o seu código do Drope One`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#eef2ee;">
<div style="display:none;max-height:0;overflow:hidden;">Seu código: ${o.code}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2ee;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;">
  <tr><td align="center" style="background:${escuro};background-image:linear-gradient(135deg,#12312c 0%,#215733 40%,#3b903e 100%);padding:22px 24px;">
    <img src="${site}/droppex-icon.png" width="44" height="44" alt="" style="display:inline-block;vertical-align:middle;border:0;">
    <span style="${font}display:inline-block;vertical-align:middle;margin-left:10px;color:#ffffff;font-size:26px;font-weight:700;letter-spacing:-0.5px;">Drope One</span>
  </td></tr>
  <tr><td style="padding:36px 28px 8px;${font}color:#0a0f0d;">
    <h1 style="margin:0 0 14px;font-size:30px;line-height:1.2;font-weight:500;">Olá! <strong style="color:${verde};font-weight:700;">${titulo}</strong></h1>
    <p style="margin:0 0 18px;font-size:16px;line-height:1.55;">${frase} <strong>Drope One</strong>.</p>
  </td></tr>
  <tr><td style="padding:0 28px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f5f2;border-radius:6px;"><tr><td align="center" style="padding:20px;${font}font-size:16px;color:#0a0f0d;">
      Código: <strong style="color:${verde};font-size:28px;letter-spacing:6px;">${o.code}</strong>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:18px 28px 0;${font}font-size:13px;line-height:1.55;color:#0a0f0d;">
    Este código vale por <strong>${o.minutos} minutos</strong>. Não compartilhe com ninguém. ${aviso}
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
  const text = `Olá! Seu código do Drope One: ${o.code}\n\nVale por ${o.minutos} minutos. Não compartilhe com ninguém. ${aviso}\n\nDrope Studio · Sua vida organizada.`;
  return { subject, html, text };
}
