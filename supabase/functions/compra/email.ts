// E-mail de boas-vindas/agradecimento depois da compra. Feito com tabelas e estilos "inline",
// que é o único jeito de ficar igual no Gmail, Outlook e celular.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function emailObrigado(o: { nome: string; email: string; site: string; valor?: number | null }) {
  const nome = o.nome ? esc(o.nome) : "";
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
    <h1 style="margin:0 0 14px;font-size:30px;line-height:1.2;font-weight:500;">${nome ? `Olá, <strong style="color:${verde};font-weight:700;">${nome}!</strong>` : `Olá! <strong style="color:${verde};font-weight:700;">Bem-vindo(a)!</strong>`}</h1>
    <p style="margin:0 0 18px;font-size:16px;line-height:1.55;">Obrigado por comprar o <strong>Drope One</strong>. Sua conta já está criada e pronta pra usar. Guarde este e-mail: ele tem seus dados de acesso.</p>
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
  const text = `Olá${o.nome ? `, ${o.nome}` : ""}!

Obrigado por comprar o Drope One. Sua conta já está criada.

Seu login: ${o.email}
Senha: a que você criou no cadastro

Entrar: ${site}

Agradecemos por escolher o Drope One.
Dúvidas: dropeone@dropestudio.com.br
Drope Studio · Sua vida organizada.`;
  return { subject, html, text };
}

/** E-mail do código de confirmação (passo 1 do cadastro), no mesmo visual. */
export function emailCodigo(o: { code: string; minutos: number }) {
  const verde = "#3b903e", escuro = "#12312c", claro = "#6dc249";
  const font = "font-family:'General Sans',Arial,Helvetica,sans-serif;";
  const site = "https://one.dropestudio.com.br";
  const subject = `${o.code} é o seu código do Drope One`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#eef2ee;">
<div style="display:none;max-height:0;overflow:hidden;">Seu código de confirmação: ${o.code}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2ee;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;">
  <tr><td align="center" style="background:${escuro};background-image:linear-gradient(135deg,#12312c 0%,#215733 40%,#3b903e 100%);padding:22px 24px;">
    <img src="${site}/droppex-icon.png" width="44" height="44" alt="" style="display:inline-block;vertical-align:middle;border:0;">
    <span style="${font}display:inline-block;vertical-align:middle;margin-left:10px;color:#ffffff;font-size:26px;font-weight:700;letter-spacing:-0.5px;">Drope One</span>
  </td></tr>
  <tr><td style="padding:36px 28px 8px;${font}color:#0a0f0d;">
    <h1 style="margin:0 0 14px;font-size:30px;line-height:1.2;font-weight:500;">Olá! <strong style="color:${verde};font-weight:700;">Falta pouco.</strong></h1>
    <p style="margin:0 0 18px;font-size:16px;line-height:1.55;">Segue o código para confirmar seu e-mail e criar sua conta no <strong>Drope One</strong>.</p>
  </td></tr>
  <tr><td style="padding:0 28px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f5f2;border-radius:6px;"><tr><td align="center" style="padding:20px;${font}font-size:16px;color:#0a0f0d;">
      Código: <strong style="color:${verde};font-size:28px;letter-spacing:6px;">${o.code}</strong>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:18px 28px 0;${font}font-size:13px;line-height:1.55;color:#0a0f0d;">
    Este código vale por <strong>${o.minutos} minutos</strong> e serve só para confirmar seu acesso. Não compartilhe com ninguém. Se não foi você, é só ignorar este e-mail.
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
  const text = `Olá! Seu código do Drope One: ${o.code}\n\nVale por ${o.minutos} minutos. Não compartilhe com ninguém. Se não foi você, ignore este e-mail.\n\nDrope Studio · Sua vida organizada.`;
  return { subject, html, text };
}

/** Aviso de vencimento (alguns dias antes), no mesmo visual. */
export function emailAviso(o: { dias: number; dia: string; plano: "anual" | "mensal" | "teste"; site: string }) {
  const teste = o.plano === "teste";
  const verde = "#3b903e", escuro = "#12312c", claro = "#6dc249";
  const font = "font-family:'General Sans',Arial,Helvetica,sans-serif;";
  const [y, m, d] = o.dia.split("-");
  const quando = o.dias === 0 ? "hoje" : o.dias === 1 ? "amanhã" : `em ${o.dias} dias`;
  const subject = teste ? `Seu teste grátis do Drope One acaba ${quando} (${d}/${m})` : `Seu Drope One vence ${quando} (${d}/${m})`;
  const link = `${o.site}/?renovar=1`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#eef2ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2ee;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;">
  <tr><td align="center" style="background:${escuro};background-image:linear-gradient(135deg,#12312c 0%,#215733 40%,#3b903e 100%);padding:22px 24px;">
    <img src="${o.site}/droppex-icon.png" width="44" height="44" alt="" style="display:inline-block;vertical-align:middle;border:0;">
    <span style="${font}display:inline-block;vertical-align:middle;margin-left:10px;color:#ffffff;font-size:26px;font-weight:700;">Drope One</span>
  </td></tr>
  <tr><td style="padding:36px 28px 8px;${font}color:#0a0f0d;">
    <h1 style="margin:0 0 14px;font-size:30px;line-height:1.2;font-weight:500;">${teste ? "Seu teste grátis acaba" : "Seu plano vence"} <strong style="color:${verde};">${quando}.</strong></h1>
    <p style="margin:0 0 18px;font-size:16px;line-height:1.55;">${teste ? `Seu teste grátis do <strong>Drope One</strong> vai até <strong>${d}/${m}/${y}</strong>. Gostou? Escolha um plano pra continuar usando sem parar. Se não escolher, o acesso fica pausado, mas <strong>nada é apagado</strong>: ao assinar, tudo volta na hora.` : `Seu plano ${o.plano} do <strong>Drope One</strong> vai até <strong>${d}/${m}/${y}</strong>. Renove pra continuar usando sem parar. Se não renovar, o acesso fica pausado, mas <strong>nada é apagado</strong>: ao pagar, tudo volta na hora.`}</p>
  </td></tr>
  <tr><td align="center" style="padding:10px 28px 26px;">
    <a href="${link}" style="${font}display:inline-block;background:#000000;color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;padding:14px 34px;border-radius:999px;">${teste ? "Escolher meu plano" : "Renovar agora"}</a>
  </td></tr>
  <tr><td style="padding:0 28px 0;"><div style="border-top:1px solid #dfe5df;"></div></td></tr>
  <tr><td align="center" style="padding:20px 28px 28px;${font}font-size:13px;line-height:1.6;color:#0a0f0d;">
    Dúvidas? <a href="mailto:dropeone@dropestudio.com.br" style="color:${verde};font-weight:700;">dropeone@dropestudio.com.br</a>
  </td></tr>
  <tr><td align="center" style="background:${escuro};padding:18px 24px;${font}color:#ffffff;">
    <span style="font-size:15px;font-weight:700;">Drope Studio</span><span style="color:${claro};font-size:13px;">&nbsp;·&nbsp;Sua vida organizada.</span>
  </td></tr>
</table></td></tr></table></body></html>`;
  const text = teste ? `Seu teste grátis do Drope One acaba ${quando} (${d}/${m}/${y}).\nEscolha seu plano aqui: ${link}\nSe não escolher, o acesso fica pausado, mas nada é apagado.\n\nDrope Studio` : `Seu plano ${o.plano} do Drope One vence ${quando} (${d}/${m}/${y}).\nRenove aqui: ${link}\nSe não renovar, o acesso fica pausado, mas nada é apagado.\n\nDrope Studio`;
  return { subject, html, text };
}

/** Boas-vindas de quem começou o teste grátis de 7 dias (sem pagamento). */
export function emailTeste(o: { dia: string; site: string }) {
  const verde = "#3b903e", escuro = "#12312c", claro = "#6dc249";
  const font = "font-family:'General Sans',Arial,Helvetica,sans-serif;";
  const [y, m, d] = o.dia.split("-");
  const subject = "Seu teste grátis do Drope One começou 💚";
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#eef2ee;">
<div style="display:none;max-height:0;overflow:hidden;">7 dias para usar tudo, de graça e sem cartão.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2ee;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;">
  <tr><td align="center" style="background:${escuro};background-image:linear-gradient(135deg,#12312c 0%,#215733 40%,#3b903e 100%);padding:22px 24px;">
    <img src="${o.site}/droppex-icon.png" width="44" height="44" alt="" style="display:inline-block;vertical-align:middle;border:0;">
    <span style="${font}display:inline-block;vertical-align:middle;margin-left:10px;color:#ffffff;font-size:26px;font-weight:700;">Drope One</span>
  </td></tr>
  <tr><td style="padding:36px 28px 8px;${font}color:#0a0f0d;">
    <h1 style="margin:0 0 14px;font-size:30px;line-height:1.2;font-weight:500;">Seu teste grátis <strong style="color:${verde};">começou!</strong></h1>
    <p style="margin:0 0 18px;font-size:16px;line-height:1.55;">Você tem <strong>7 dias</strong> para usar tudo do <strong>Drope One</strong>, de graça e sem cartão. O teste vai até <strong>${d}/${m}/${y}</strong>. Gostou? É só escolher um plano. Tudo o que você criar fica guardado.</p>
  </td></tr>
  <tr><td align="center" style="padding:10px 28px 26px;">
    <a href="${o.site}" style="${font}display:inline-block;background:#000000;color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;padding:14px 34px;border-radius:999px;">Entrar no Drope One</a>
  </td></tr>
  <tr><td style="padding:0 28px 0;"><div style="border-top:1px solid #dfe5df;"></div></td></tr>
  <tr><td align="center" style="padding:20px 28px 28px;${font}font-size:13px;line-height:1.6;color:#0a0f0d;">
    Dúvidas? <a href="mailto:dropeone@dropestudio.com.br" style="color:${verde};font-weight:700;">dropeone@dropestudio.com.br</a>
  </td></tr>
  <tr><td align="center" style="background:${escuro};padding:18px 24px;${font}color:#ffffff;">
    <span style="font-size:15px;font-weight:700;">Drope Studio</span><span style="color:${claro};font-size:13px;">&nbsp;·&nbsp;Sua vida organizada.</span>
  </td></tr>
</table></td></tr></table></body></html>`;
  const text = `Seu teste grátis do Drope One começou!\n\nVocê tem 7 dias para usar tudo, de graça e sem cartão. Vai até ${d}/${m}/${y}.\nEntrar: ${o.site}\n\nDrope Studio · Sua vida organizada.`;
  return { subject, html, text };
}
