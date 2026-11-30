# FilaViva

Frontend em React, TypeScript e Vite para acompanhar a fila virtual de eventos, reservar ingressos e confirmar a compra na janela de admissão.

## Desenvolvimento

Use Node.js 20.19+ ou 22.12+ e npm. Com a API do FilaViva em execução na porta 3000, rode a partir da raiz do workspace:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Abra [http://localhost:5173/filaviva/](http://localhost:5173/filaviva/). O frontend usa `http://localhost:3000` por padrão. Defina `VITE_API_BASE_URL` em `.env.local` se a API estiver em outro endereço e reinicie o Vite.

Se o navegador bloquear CORS no ambiente de desenvolvimento, configure `VITE_API_BASE_URL=/filaviva/api` e `VITE_API_PROXY_TARGET=http://localhost:3000` em `.env.local`. O Vite encaminhará o REST e o transporte do Socket.IO pela mesma origem. Em produção, use uma origem de API permitida ou configure o proxy para também encaminhar `/filaviva/api/socket.io/` a `/socket.io/` com suporte a upgrade WebSocket.

## Build

```powershell
npm run build
npm run preview
```

O build fica em `dist/`. Na hospedagem, sirva os arquivos sob `/filaviva/` e direcione rotas internas sem arquivo correspondente para `/filaviva/index.html`.

## Roteiro para apresentação

1. Acesse a aplicação com uma conta administrativa de teste. A API determina o papel pelo e-mail em `ADMIN_EMAILS` durante o cadastro.
2. Em **Administração**, crie um evento. Para demonstrar avanço em etapas, use lotes de 1 pessoa, um intervalo de 15 segundos e uma janela de 30 segundos.
3. Abra perfis separados do navegador para as contas de participante. Faça login, abra o mesmo evento e entre nas filas em sequência antes do próximo lote. Use perfis independentes ou contextos de navegação separados para evitar copiar o token rotativo de uma sessão.
4. Mostre a posição, o total de pessoas e a contagem até o próximo lote. Em uma sessão admitida, escolha a quantidade, reserve e clique em **Confirmar compra**. Deixe o prazo terminar na outra e mostre a opção de voltar ao final da fila.
5. Consulte **Meus pedidos** na conta do participante e **Ver pedidos do evento** nos detalhes do evento com a conta administrativa.

## Contratos e dependências

- As ações usam REST. O namespace `/queue` do Socket.IO v4 envia estoque, estatísticas e estado pessoal. O frontend reassina a cada reconexão e usa consultas REST a cada quatro segundos enquanto a assinatura estiver indisponível.
- As requisições REST e o Socket.IO compartilham a renovação da sessão. A compra reutiliza a mesma chave de idempotência em novas tentativas após timeout, falha de rede ou confirmação ainda em processamento.
- Eventos, fila e pedidos dependem da API oficial e dos serviços de banco e Redis.
- A sessão usa `sessionStorage` para sobreviver ao recarregamento da aba. Os tokens ficam acessíveis ao JavaScript da origem, por isso use HTTPS e evite copiar uma aba autenticada para testar outra conta. O backend controla a validade dos tokens e as permissões.
