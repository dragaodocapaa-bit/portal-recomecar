# Recomeçar Church — Portal de membros

Next.js 14 (App Router) + TypeScript + Tailwind + Supabase (Auth, Postgres, Storage, RLS).

## 1. Subir o projeto
1. Crie um projeto em supabase.com.
2. No **SQL Editor**, rode `supabase/migrations/0001_schema.sql` e depois `0003_seguranca_aprovacoes.sql` (projeto novo).
   **Banco que já foi criado com a versão antiga?** Rode só `supabase/migrations/0002_fix_notify_and_theme.sql` (corrige o erro ao criar eventos/publicações e troca a cor de destaque para cinza). Pode rodar mais de uma vez.
   **Rode também a `0013_dizimos_e_arquivos.sql`** (registro de dízimos e a área de Arquivos da administração; cria o bucket privado `arquivos`). Pode rodar mais de uma vez.
   **Rode também a `0011_email_e_lembretes.sql`** (opção de e-mail no perfil e controle de lembretes) **e a `0012_email_avisos_e_publicacoes.sql`** (e-mail de avisos e publicações).
   **Rode também a `0010_agenda_de_reunioes_para_lideres.sql`** (agenda de reuniões para líderes).
   **Rode também a `0009_ministerio_detalhes_para_lideres.sql`** (só líderes e administradores veem quem respondeu).
   **Rode também a `0008_ministerios.sql`** (ministérios, mural do grupo, reuniões e enquetes).
   **Rode também a `0007_link_de_compartilhamento.sql`** (link público de publicações, avisos e eventos).
   **Rode também a `0006_sem_familia_crianca_contagem.sql`**: remove o cadastro de família do fluxo, cria os campos de sexo e e-mail do responsável (criança) e a contagem de homens/mulheres/crianças para o admin. Não apaga dados antigos de família.
   **Em qualquer banco (novo ou antigo), rode também `0003_seguranca_aprovacoes.sql` `0004_excluir_conta.sql` (exclusão de contas pelo admin) e `0005_integrantes_com_conta.sql` (integrantes com e-mail/senha e crianças)**. A 0005 exige a variável `SUPABASE_SERVICE_ROLE_KEY` (Settings → API → service_role) no servidor/Vercel, **sem** prefixo NEXT_PUBLIC: corrige a brecha de vínculo a famílias de terceiros, cria a aprovação de contas novas e os pedidos de entrada em família. Contas já existentes continuam aprovadas.
3. Defina o **administrador principal** (rode no SQL Editor, com o e-mail real):
   `insert into public.bootstrap_admin(email) values ('seu-email@igreja.com');`
   Ao criar a conta com esse e-mail e **confirmá-lo**, o acesso admin (com financeiro e gestão de admins) é liberado pelo banco. Se a conta já existir e estiver confirmada, rode antes: `select public.grant_bootstrap_admin(id, email, email_confirmed_at) from auth.users where lower(email)=lower('seu-email@igreja.com');` como dono do banco.
4. Em **Authentication → Providers → Email**: mantenha "Confirm email" LIGADO (a segurança do admin por e-mail depende disso).
5. Em **Authentication → URL Configuration**: Site URL = URL do site; Redirect URLs: `https://SEU-SITE/auth/callback` e `http://localhost:3000/auth/callback`.
6. Copie `.env.example` para `.env.local` e preencha URL e anon key (Settings → API).
7. `npm install` e `npm run dev`. Em produção: Vercel, com as mesmas variáveis de ambiente.

## 2. Logo e cores
A logo já está aplicada: `public/logo.png` (branca, fundos escuros), `public/logo-dark.png` (preta, fundos claros) e o ícone da aba em `src/app/icon.png`. Para trocar, substitua esses arquivos mantendo os nomes. O tema usa preto, branco e cinza (paleta em `tailwind.config.ts`); a cor de destaque (cinza) pode ser alterada em Admin → Configurações.

## 3. Segurança (resumo)
- Admin/financeiro: tabela `admin_permissions` + funções `is_admin()`, `has_finance()` no banco, usadas nas policies RLS. Páginas e ações também validam no servidor (`requireAdmin`, `requireFinance`).
- Famílias isoladas por RLS (`in_family`, `is_guardian_of`). Aniversariantes via função que só expõe nome, foto, dia e família de quem permitiu.
- Auditoria automática (`audit_logs`) de publicações, avisos, eventos, finanças, famílias, perfis e permissões.
- Fotos ficam em buckets públicos com nome aleatório (não listáveis). Para LGPD mais rígida, torne `avatars` privado e use URLs assinadas.
- Cadastro: a família é criada no banco (trigger) a partir dos dados do formulário. Toda conta nova fica **pendente** até um admin aprovar (Admin → Aprovações); pendente não lê nada, nem pela API (RLS com `is_approved()`).
- Entrada em família: ninguém é vinculado sozinho. A pessoa (com conta aprovada) pede com o **código da família** e o **responsável aprova ou recusa**. Integrante pré-cadastrado com e-mail gera um convite que a própria pessoa confirma e o responsável aprova. Só o banco grava vínculos (funções `request_join_family`, `decide_join_request`), e um trigger (`guard_family_member`) impede alterar `profile_id` pela API.

## 4. Roteiro de testes (faça antes de abrir para a igreja)
1. Cadastrar a conta do admin principal → confirmar e-mail → ver o botão "Painel administrativo".
2. Cadastrar um membro comum (sem família) e abrir `/admin` → deve voltar ao dashboard. Abrir `/admin/financeiro` → bloqueado.
3. Cadastrar um responsável com família e 2 integrantes (um com e-mail). Aprovar as contas em Admin → Aprovações. Cadastrar e aprovar a conta desse e-mail → ela recebe um convite em Família; confirmar → o responsável vê o pedido e aprova → vinculada (sem duplicar).
3b. Cadastrar conta nova e abrir `/dashboard` → deve ir para "Aguardando aprovação". Teste da brecha: logado como responsável, via API tentar `insert`/`update` em `family_members` com `profile_id` de outra pessoa → deve falhar.
4. Cadastrar uma segunda família. Logado como a 1ª, tentar ver `/familia` → só aparece a própria. No SQL Editor, simule: `select * from family_members` como usuário autenticado deve retornar só os da própria família.
5. Admin: publicar post com imagem, aviso urgente fixado, evento semanal repetido; conferir no dashboard/agenda do membro e o sino de notificações.
6. Admin: dar permissão financeira a outro admin e retirá-la; conferir que o menu some e o acesso é negado.
7. Financeiro: lançar receita/despesa, filtrar período, exportar Excel e PDF.
8. Recuperar senha e alterar senha pelo perfil.


## 5. Sem famílias (0006)
- O site não tem mais cadastro nem telas de família. Cada pessoa cria só a própria conta.
- **Criança** = menor de 12 anos (decidido pelo banco, pela data de nascimento). No cadastro, o e-mail informado passa a ser o do responsável (pode ser o mesmo de uma conta que ele já tenha). Como o login exige e-mail único, a conta da criança usa um endereço "apelido" `responsavel+crianca-xxxxx@provedor`, que chega na caixa de entrada do responsável. O e-mail real do responsável fica salvo em `profiles.guardian_email`.
- Contagem de homens, mulheres e crianças: Admin → Visão geral (só administradores; função `church_counts`). Quem não informou o sexo aparece como "sem sexo informado" no total; edite em Admin → Membros.
- E-mails de confirmação/recuperação são enviados pelo SMTP configurado no Supabase (Brevo): nada no código precisa mudar.

## 6. Link de compartilhamento (0007)
- Toda publicação, aviso e evento tem um link público `/c/<código>` que abre **sem login**, com prévia (imagem, título e descrição) ao colar no WhatsApp.
- No painel admin, cada item tem os botões **Copiar link** e **WhatsApp**, e o campo **Quem pode ver**: *Todos os membros* (aparece no portal e notifica) ou *Somente com o link* (escondido dos membros, sem notificação).
- O link continua funcionando mesmo quando o item é para todos os membros. Para desativar um link, exclua o item.

## 7. PDF do financeiro
Em Admin → Financeiro → **Exportar PDF**, escolha o período antes de gerar: mês atual, últimos 3, 6, 9 ou 12 meses, um mês específico ou o ano inteiro. O relatório sai em A4 com a logo, resumo (receitas, despesas, resultado, saldo anterior e final), resumo por categoria e por mês, lista de movimentações e campos de assinatura.

## 8. PDF dos relatórios
Admin → Relatórios → **Exportar PDF** usa o mesmo padrão formal do financeiro: logo da Recomeçar, indicadores em destaque, crescimento mensal e aniversariantes com totais, campos de assinatura e rodapé com número de página.

## 9. Prévia do link
- **Copiar mensagem** copia um texto pronto (título, data/local e o link) para colar no WhatsApp; o botão do WhatsApp abre a conversa com o mesmo texto.
- A prévia mostra a imagem do item; quando o item não tem imagem, mostra o cartão da Recomeçar (`public/og-recomecar.png`).
- O endereço que aparece embaixo da prévia é o domínio do site. Para aparecer um endereço da igreja (ex.: recomecarchurch.com.br), adicione um domínio próprio na Vercel (Settings → Domains).

## 10. Ministérios (0008)
- **Admin → Ministérios:** crie grupos (já vêm Louvor, Jovens, Mulheres, Homens, Diaconato, Financeiro e Secretaria), adicione participantes e marque **líderes**.
- **Mural do grupo** (menu Ministérios, para participantes): o líder (ou o administrador) publica **avisos**, **reuniões** (cada um marca Vou / Talvez / Não posso e todos veem quem confirmou) e **enquetes** (uma ou várias respostas, com encerramento opcional). Só participantes do ministério e administradores veem o conteúdo.
- Clicar de novo na opção escolhida desmarca a resposta. Nas enquetes só aparecem as contagens; os nomes aparecem apenas nas reuniões.

## 11. Link de uma publicação do ministério (0009)
- Em cada aviso, reunião ou enquete do mural, líderes e administradores têm **Copiar mensagem** e o botão do WhatsApp: o link abre direto aquela publicação para a pessoa responder.
- O link **exige login** e só funciona para participantes do ministério (quem não está no grupo vê um aviso de acesso restrito). Quem não estiver logado entra e volta automaticamente para o link.
- **Detalhes das respostas** (nomes, horário e quem ainda não respondeu) aparecem só para líderes do ministério e administradores. Os demais participantes veem apenas as contagens.

## 12. Reuniões dos ministérios na agenda
As reuniões publicadas no mural de um ministério aparecem na **Agenda** (e em "Próximos eventos" do início) de cada participante daquele ministério, em preto e com a etiqueta "Ministério · Nome". Quem não participa do grupo não vê (nem o administrador, a menos que também seja participante). Ao tocar na reunião, o botão leva para confirmar presença. Os eventos públicos da igreja continuam aparecendo para todos.

## 13. Agenda: toque no dia
Na Agenda (visão Mês), tocar em um dia que tem compromisso abre um painel com todos os eventos daquele dia: horário, local, responsável e a descrição completa (funciona no celular e no computador). Nas reuniões de ministério o painel traz o botão para confirmar presença.

## 14. Quem vê as reuniões de ministério (0010)
- **Membro comum da igreja:** não vê nenhuma reunião de ministério.
- **Participante de um ministério:** vê na agenda só as reuniões do próprio ministério e pode confirmar presença.
- **Líder de qualquer ministério:** vê as do próprio ministério (com confirmação de presença) e também as reuniões dos outros ministérios, **só como informação** (nome do ministério, título, data e local, sem descrição e sem confirmar), para não marcar datas em conflito. Aparecem com contorno preto na agenda.
- **Administrador:** na agenda vê só as dos grupos de que participa; todas ficam em Admin → Ministérios → Abrir mural.

## 15. Calendário do celular, e-mails e lembretes (0011)
**Adicionar ao calendário:** ao abrir um evento na Agenda há os botões *Adicionar ao calendário do celular* (arquivo .ics, com alarmes de 1 dia e 1 hora antes) e *Google Agenda*.

**E-mails automáticos** (pela API da Brevo, a mesma conta do SMTP do Supabase):
- **Ao criar um evento público** (Admin → Agenda): e-mail para todos os membros aprovados. A caixa *Avisar todos os membros por e-mail* vem marcada.
- **Ao publicar no mural de um ministério** (aviso, reunião ou enquete): e-mail só para os participantes daquele ministério. A caixa vem marcada.
- **Lembrete diário** (08h, horário de Brasília): eventos públicos e reuniões de ministério das próximas ~30 horas. Eventos públicos vão para todos os membros; reuniões, só para o ministério. Cada item é lembrado uma única vez.
- Eventos "somente com o link" nunca enviam e-mail. Criança recebe no e-mail do responsável (sem repetir o mesmo endereço). Cada pessoa pode desligar em **Perfil → Receber e-mails**.

**Configuração na Vercel (Settings → Environment Variables):**
- `BREVO_API_KEY`: chave de API da Brevo (Brevo → SMTP e API → Chaves de API → Gerar).
- `EMAIL_FROM`: e-mail remetente já verificado na Brevo (o mesmo do SMTP).
- `EMAIL_FROM_NAME` (opcional): nome que aparece, ex.: Recomeçar Church.
- `CRON_SECRET`: qualquer texto longo e aleatório (a Vercel o envia sozinha ao rodar o lembrete diário).
- `SUPABASE_SERVICE_ROLE_KEY` e `NEXT_PUBLIC_SITE_URL` já devem existir.
Depois de adicionar as variáveis, faça um novo deploy. Plano gratuito da Brevo: 300 e-mails por dia.

## 16. Nossa História
- Menu **Nossa história** : página em tela cheia, no escuro, que conta a história da igreja em 7 capítulos. O texto é escrito letra por letra conforme o membro rola; o broto de folha cresce, a data de 09/12/2024 "sobe" contando, as palavras-chave surgem e, no final, um contador mostra há quantos dias a igreja caminha. Há botão **Pular animações** e respeita a opção "reduzir movimento" do aparelho.
- **Fotos:** Admin → Nossa história. Até 4 fotos por capítulo; elas aparecem suavemente (fora de foco para nítido) ao lado do texto. As fotos são reduzidas automaticamente antes de subir. Capítulo sem foto fica só com o texto.
- O texto fica em `src/components/HistoryStory.tsx` (objeto `T`, no topo do arquivo), caso queira ajustar uma palavra. Não precisa de migration.

### Fotos que já vêm na página
`public/historia/` traz 4 fotos da igreja: a pregação com o nome Recomeçar no telão (capítulo 2), a fachada e o salão do primeiro espaço (capítulo 3) e a família (capítulo 4). Elas aparecem enquanto o admin não enviar outras para o mesmo capítulo; ao enviar fotos novas em Admin → Nossa história, as novas passam a valer no lugar.

## 17. E-mail de avisos e publicações da igreja (0012)
Vale para **Admin → Mural de Avisos** e **Admin → Publicações** (os avisos de ministério continuam como antes).
- **Publicações:** toda publicação nova (pública) manda automaticamente um e-mail a todos os membros com o **título e a descrição**, como uma notificação. Não há caixa para marcar. Publicação agendada envia na hora marcada. Editar depois não reenvia.
- **Avisos:** a caixa *Avisar todos os membros por e-mail* vem marcada e pode ser desmarcada. Ao salvar, o e-mail sai na hora (aviso agendado: na hora marcada). Cada item só dispara o "novo" uma vez. Na lista aparece **E-mail enviado** ou **E-mail pendente**.
- **Lembretes:** *Publicações* usam a *Data do evento* e o *Horário*; *Avisos* têm o campo opcional *Data e hora do aviso*. Com data preenchida, os membros recebem um lembrete cerca de **1 dia antes** e outro **poucas horas antes** (≈4 h; só se houver horário). Sem data, só o e-mail de "novo".
- Itens "somente com o link" nunca enviam e-mail. Quem desligou em Perfil não recebe. Criança recebe no e-mail do responsável.
- **Frequência do agendador:** o `vercel.json` roda 1x por dia (08h de Brasília) — compatível com o plano gratuito da Vercel. Nesse ritmo o lembrete "de poucas horas" só pega eventos do mesmo dia pela manhã. Para ele valer a qualquer hora, rode o agendador a cada hora: no plano Pro troque o `schedule` para `"0 * * * *"`; no plano gratuito, use um serviço gratuito como o cron-job.org chamando `https://SEU-SITE/api/cron/lembretes` de hora em hora com o cabeçalho `Authorization: Bearer SEU_CRON_SECRET`.

## 18. Dízimos (0013)
Admin → **Dízimos** (também há o botão *Dízimos* em Membros). **Só administradores com permissão financeira** veem e registram (mesma regra do Financeiro, garantida pelo banco).
- **Registro do mês:** escolha o mês; cada membro ativo aparece com o campo de valor. Digite (ex.: `150`, `150,50`, `1.250,00`) e toque em **Registrar**. Para corrigir, altere e toque em **Atualizar**; **Remover** apaga o lançamento. Há um registro por membro e por mês, busca por nome e filtro *Dizimaram / Não dizimaram*. Não aceita mês futuro.
- **Comparativos:** escolha o período (só o mês, 3, 6, 9 ou 12 meses) e, se quiser, um segundo mês em *Comparar com o mês*. Mostra arrecadado, dizimistas, quem não dizimou, adesão (%), média por dizimista e variação em relação ao mês anterior, gráfico de evolução, tabela de cada dizimista por mês e a lista de quem mudou entre dois meses.
- **PDF e Excel** seguem exatamente o período escolhido na tela.
- **Relatórios → Relatório de Membros:** para quem tem permissão financeira aparece o bloco *Dízimos* (mês à escolha, quem dizimou e quem não dizimou, evolução de 6 meses), e o PDF do relatório de membros inclui essas tabelas. Quem não tem a permissão não vê nada disso, nem no PDF.
- **Ficha do membro** (Admin → Membros → Ver / editar): histórico dos últimos 12 meses.
- Contam como "não dizimaram" os membros **ativos e aprovados**, exceto contas de criança (menores de 12 anos). Se uma conta for excluída, o histórico e os totais continuam (fica o nome do registro, marcado "inativo").
- O registro de dízimos é separado do Financeiro: não cria lançamento de receita automaticamente. A auditoria dos dízimos só é visível para quem tem permissão financeira.

## 19. Arquivos da administração (0013)
Admin → **Arquivos**: pastas e subpastas para guardar relatórios exportados (financeiro, membros, dízimos…) e outros documentos. Só administradores acessam.
- **Nova pasta** (dentro da pasta aberta), **enviar arquivos** (arrastar ou escolher; vários de uma vez), **Baixar**, **Mover** e **Excluir** (arquivo ou pasta inteira, com confirmação).
- Aceita PDF, Word, Excel, PowerPoint, CSV, TXT, ZIP e imagens, até **25 MB** por arquivo.
- **Somente financeiro:** quem tem permissão financeira pode marcar uma pasta como restrita; só essas pessoas a veem, e as subpastas/arquivos dentro herdam a restrição. Um arquivo restrito só pode ser movido para outra pasta restrita. A restrição não pode ser alterada depois de criada (crie outra pasta).
- Os arquivos ficam num bucket **privado** (`arquivos`). O envio vai direto do navegador por um link temporário e o download usa um link que vale 60 segundos, gerado pelo servidor depois de conferir a permissão. Exige `SUPABASE_SERVICE_ROLE_KEY` (já necessária ao projeto).
