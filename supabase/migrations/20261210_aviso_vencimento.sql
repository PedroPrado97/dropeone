-- Aviso de vencimento: todo dia às 9h (Brasília) a função "compra" manda e-mail para quem vence nos próximos 5 dias.
select cron.schedule('aviso-vencimento', '0 12 * * *',
  $$select net.http_post(url := 'https://mcqysvoyjuezmunmnyya.supabase.co/functions/v1/compra', body := '{"action":"remind"}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb)$$);
