# 3D Loading Sim & Route Optimization

O **3D Loading Sim** é uma plataforma logística avançada construída para resolver problemas complexos de cubagem (simulação de empacotamento 3D) e otimização de rotas de entrega. Originalmente desenvolvida para atender às necessidades operacionais da Atala Colchões, a ferramenta permite importar dados do ERP, organizar pedidos em tempo real, visualizar o carregamento de veículos em 3D e traçar rotas otimizadas por inteligência artificial.

---

## 🚀 Principais Funcionalidades

### 📦 Simulação de Cubagem 3D (3D Packing Engine)
* **Visualizador 3D Interativo:** Permite que operadores visualizem exatamente como a carga ficará disposta dentro do baú do caminhão.
* **Suporte a Múltiplos Volumes:** Preparado para lidar com produtos complexos (como sofás e kits), desmembrando-os em suas partes componentes durante a simulação.
* **Lógica Avançada:** Consideração rigorosa das dimensões dos produtos (em centímetros ou metros) com restrições LIFO (Last-In, First-Out) realistas baseadas na ordem de descarga da rota.

### 🗺️ Otimização e Clusterização de Rotas (AI Route Optimization)
* **Integração Google Maps:** Visualização geográfica clara da sequência de entregas em um mapa interativo.
* **Agrupamento Inteligente (AI Clustering):** Utilização de algoritmos de clusterização (como K-Means) para analisar destinos e agrupar pedidos automaticamente em rotas lógicas e próximas geograficamente.
* **Gestão de Frota e Custos:** Cálculo automatizado das distâncias entre clientes e o depósito, fornecendo métricas essenciais como o consumo estimado de combustível para a viagem completa.

### ⚖️ Gestão de "Saldo de Pedidos" (Partial Loads)
* **Separação Automática:** Quando uma carga excede a capacidade volumétrica ou de peso do veículo selecionado, o sistema identifica os itens que não couberam ("unfit").
* **Geração de Saldos:** Criação automática de novos pedidos residuais para as quantidades não carregadas. Esses saldos voltam imediatamente para a Mesa de Operações, prontos para serem reprogramados sem perda de informação.

### 🔄 Integração Contínua com ERP
* **Sincronização em Background:** Um "Worker" dedicado (`npm run worker`) busca constantemente novos pedidos e atualizações de clientes do sistema legado da empresa.
* **Multi-Banco de Dados:** Conectores prontos para os principais bancos de dados do mercado, incluindo Firebird, SQL Server, Oracle, MySQL e Postgres.

### 💻 Interface e Experiência do Usuário (UI/UX)
* **Mesa de Operações Dinâmica:** Um painel de controle fluido onde o operador de logística consegue arrastar, organizar e gerenciar viagens facilmente.
* **Navegação do Motorista:** Interface simplificada pensada para dispositivos móveis, permitindo que os motoristas sigam rotas otimizadas cliente a cliente de forma eficiente.
* **Ações Rápidas:** Criação ou correção rápida de dados de produtos pendentes ("Quick Add") diretamente do fluxo de preparação de carga.

---

## 🛠️ Stack Tecnológico

A aplicação foi construída com tecnologias modernas, garantindo performance tanto no servidor quanto na renderização de gráficos 3D no navegador do cliente:

* **Frontend e Framework:** Next.js (App Router), React
* **Estilização e Componentes:** Tailwind CSS, Shadcn UI
* **Gráficos 3D:** Three.js, React Three Fiber (R3F), Drei
* **Mapas e Localização:** @vis.gl/react-google-maps, Google Maps API
* **Engine de Empacotamento:** binpackingjs
* **Backend e Banco de Dados:** Drizzle ORM com suporte a PostgreSQL (além dos conectores de leitura para ERPs).
* **Tarefas Agendadas (Cron):** node-cron / scripts TSX paralelos.

---

## ⚙️ Como Executar o Projeto Localmente

### Pré-requisitos
* Node.js (v18 ou superior)
* Acesso a um banco de dados PostgreSQL
* Chave de API do Google Maps com suporte a Maps JavaScript API e Geocoding.

### Passo a Passo

1. **Clone o repositório** e entre no diretório do projeto.
2. **Instale as dependências:**
   ```bash
   npm install
   ```
3. **Configure as Variáveis de Ambiente:**
   Crie um arquivo `.env` na raiz do projeto contendo as credenciais de banco e chaves de API. Exemplo:
   ```env
   DATABASE_URL="postgres://user:password@localhost:5432/3d_loading_sim"
   NEXT_PUBLIC_GOOGLE_MAPS_API_KEY="SUA_CHAVE_AQUI"
   # ... outras variáveis do ERP
   ```
4. **Prepare o Banco de Dados:**
   Execute o Drizzle para gerar as tabelas necessárias:
   ```bash
   npm run db:push
   ```
5. **Inicie o Servidor de Desenvolvimento:**
   ```bash
   npm run dev
   ```
   Acesse a aplicação no navegador via `http://localhost:3000`.

6. **(Opcional) Sincronização de Dados:**
   Para habilitar a importação de pedidos do ERP em segundo plano, inicie o worker:
   ```bash
   npm run worker
   ```

---

## 🏗️ Estrutura do Projeto

* `/app` - Rotas, páginas e layouts da aplicação Next.js.
* `/components` - Componentes React reutilizáveis (UI e blocos de negócios).
* `/lib` - Lógicas de negócio, schemas Drizzle, actions e funções utilitárias.
* `/worker` - Scripts responsáveis por consultar o ERP legado e atualizar o banco de dados da plataforma.
* `/scripts` - Ferramentas internas para manutenção de banco, limpeza de geolocalizações e outras migrações.

---

*Desenvolvido como solução de ponta para enfrentar e simplificar desafios complexos da logística.*
