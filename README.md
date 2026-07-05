## Loading-Sim: Revolucionando a Logística de Cubagem e Roteirização! 📦🚛

Apresentando o 3D-Loading-Sim: Revolucionando a Logística de Cubagem e Roteirização! 

Tenho muito orgulho de compartilhar um dos projetos mais desafiadores e completos que desenvolvi recentemente. O 3D-Loading-Sim nasceu para resolver uma dor real e complexa da Atala Colchões (Imperatriz - MA), mas foi arquitetado como uma plataforma robusta capaz de otimizar o setor de expedição de qualquer empresa de logística, varejo ou distribuição.


### Qual o grande problema que resolvemos? 
Otimizar o espaço físico do caminhão (cubagem) e, simultaneamente, garantir que a ordem de carregamento respeite a rota de entrega.

#### Como funciona a plataforma na prática (A Jornada do Usuário):

1.  Importação Inteligente e Automática: Esqueça planilhas manuais. A plataforma se conecta via SQL diretamente ao ERP da empresa, sincronizando pedidos, clientes e cadastros de produtos (incluindo itens multi-volumes complexos, como sofás) de forma totalmente automatizada.

 2. Roteirização com IA e Google Maps:

 Através de integração de ponta com a API do Google Maps e algoritmos de IA (K-Means Clustering), o sistema agrupa os pedidos geograficamente, calculando distâncias precisas e estimando o consumo de combustível para criar a rota perfeita. 

3.  Mesa de Operações Dinâmica: 
O gestor de frota visualiza os pedidos em um painel interativo, aloca as entregas para os veículos disponíveis e valida as capacidades de peso e volume em tempo real. 

4. Simulação 3D e Engine de Cubagem: Aqui a mágica acontece. O sistema gera uma visualização 3D interativa da carroceria do caminhão. Nosso algoritmo de Bin Packing calcula o encaixe perfeito das caixas. 

5. Ordem de Descarga (LIFO): O cálculo 3D leva em consideração a rota definida. A regra é clara: Last In, First Out (Último a entrar, primeiro a sair). O primeiro cliente da rota fica na porta do baú, poupando horas de trabalho braçal do motorista.


Frontend & Backend: Next.js 16 e React 19 com TypeScript, garantindo uma aplicação full-stack robusta e tipada de ponta a ponta.
Renderização 3D: Three.js (@react-three/fiber), rodando algoritmos matemáticos complexos em Web Workers para não travar a interface do usuário.

Banco de Dados: Drizzle ORM garantindo queries performáticas e seguras.
Design: UI/UX moderna, responsiva e focada na experiência do usuário (Tailwind CSS + Shadcn).

O 3D-Loading-Sim não é apenas um sistema de gestão, é uma ferramenta estratégica para redução de custos com frete, economia de combustível e ganho absurdo de produtividade na doca de carregamento.

## Acesse aqui as imagens do Projeto:
link: <https://www.marquesfullstack.com.br/projects/16>
