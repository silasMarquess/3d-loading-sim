# Contexto do Projeto: Sistema de Cubagem 3D (Estofados & Colchões)

## 1. Objetivo do Projeto

Desenvolver uma aplicação de otimização de carga baseada no algoritmo **3D Bin Packing** para uma empresa de venda de estofados e colchões[cite: 1, 4]. O foco principal é maximizar a ocupação volumétrica do baú dos caminhões, garantir a integridade dos produtos frágeis e otimizar a logística de entrega através da roteirização lógica[cite: 3, 4].

---

## 2. Pilares e Regras de Negócio

Para evitar prejuízos e retrabalho, o sistema deve operar sob as seguintes diretrizes estritas:

- **Lógica LIFO (Last-In, First-Out):** A organização deve respeitar a ordem de entrega (Stop_ID)[cite: 3, 4]. Itens da primeira entrega devem estar próximos à porta[cite: 3, 4].
- **Integridade Física:** Respeito aos limites de empilhamento (_Stacking Limit_) para evitar que peças pesadas esmaguem itens frágeis[cite: 3, 4].
- **Restrições de Orientação:** Controle rígido sobre quais faces podem ser apoiadas (ex: pés de sofás para baixo, colchões em posições específicas)[cite: 3, 4].
- **Padding Logístico:** Aplicação de margem de segurança (folga) nas dimensões para acomodar a expansão natural de espumas e embalagens[cite: 3, 4].

---

## 3. Especificações Técnicas (Inputs & Outputs)

### 3.1. Dados de Entrada (Inputs)

- **Produtos:** SKU, dimensões ($C \times L \times A$), peso, nível de fragilidade, limite de carga sobre a face superior e permissões de giro[cite: 3, 4].
- **Veículo:** Dimensões úteis internas, capacidade total de carga (Payload) e limites por eixo[cite: 3, 4].
- **Rota:** Sequência de paradas (Stop_ID) vinculada a cada item do pedido[cite: 3, 4].

### 3.2. Dados de Saída (Outputs)

- **Coordenadas (X, Y, Z):** Localização exata de cada volume no espaço 3D do baú[cite: 3, 4].
- **Orientação:** Estado final de rotação de cada peça[cite: 3, 4].
- **Sequência de Estivagem:** Passo-a-passo visual para o carregamento na doca[cite: 3, 4].
- **Indicadores:** Percentual de ocupação e cálculo do Centro de Gravidade (CG)[cite: 3, 4].

---

## 4. Arquitetura de Software e Interface

### Telas Requisitadas

1. **Gestão de Expedição:** Importação de pedidos do ERP e seleção de veículos/rotas[cite: 3, 4].
2. **Visualizador 3D:** Interface interativa para inspeção da carga, colorida por parada de entrega, com suporte a ajuste manual (Drag & Drop) e detecção de colisão[cite: 3, 4].
3. **Relatórios:** Geração de manuais de carregamento e mapas de camadas em PDF[cite: 3, 4].

---

## 5. Stack Tecnológica

- **Frontend:** nextjs
- **Banco de Dados:** postgres
- **Algoritmo de Cubagem:** 3d-bin-packing
- **Visualização 3D:** @react-three/fiber
- **Outras:** @prisma/client, @tailwindcss/postcss, @types/node

## 6. Modelo de Dados

### Veículos (vehicles)

Armazena as dimensões e características dos veículos disponíveis para carregamento.

| Coluna             | Tipo    | Descrição                       |
| ------------------ | ------- | ------------------------------- | -------- |
| `id`               | uuid    | Chave primária                  |
| `descricao`        | text    | Nome ou apelido do veículo      |
| `comprimento_util` | numeric | Comprimento interno útil em cm  |
| `largura_util`     | numeric | Largura interna útil em cm      |
| `altura_util`      | numeric | Altura interna útil em cm       |
| `capacidade_kg`    | numeric | Peso máximo suportado (payload) | opcional |

### Produtos (products)

Catálogo de itens que serão carregados no baú.

| Coluna                          | Tipo    | Descrição                                            |
| ------------------------------- | ------- | ---------------------------------------------------- | -------- |
| `id`                            | uuid    | Chave primária                                       |
| `descricao`                     | text    | Nome ou descrição do produto                         |
| `comprimento_util`              | numeric | Dimensão em mm                                       |
| `largura_util`                  | numeric | Dimensão em mm                                       |
| `altura_util`                   | numeric | Dimensão em mm                                       |
| `padding_logistico_mm`          | numeric | Folga de segurança em mm                             | opcional |
| `peso_kg`                       | numeric | Peso do produto em kg                                |
| `pode_deitar`                   | boolean | Se o produto pode ser deitado                        | opcional |
| `pode_de_lado`                  | boolean | Se o produto pode ser deitado de lado                | opcional |
| `face_obrigatoria_cima`         | enum    | "TOP", "BOTTOM", "ANY"                               | opcional |
| `limite_carga_sobre_produto_kg` | numeric | Limite de peso que pode ser colocado sobre este item | opcional |

### Pedidos (pedidos)

Representa um pedido importado do ERP, consolidando as entregas de um cliente.

| Coluna         | Tipo      | Descrição                                        |          |
| -------------- | --------- | ------------------------------------------------ | -------- |
| `id`           | uuid      | Chave primária                                   |          |
| `codigo_erp`   | text      | Código de identificação do pedido no sistema ERP | opcional |
| `cliente_nome` | text      | Nome do cliente associado ao pedido              |          |
| `data_pedido`  | timestamp | Data em que o pedido foi realizado ou importado  |          |
| `status`       | text      | Status do pedido (ex: pendente, carregado)       |          |

### Itens do Pedido (pedido_itens)

Mapeia quais produtos compõem cada pedido e sua sequência de entrega.

| Coluna       | Tipo    | Descrição                            |
| ------------ | ------- | ------------------------------------ |
| `id`         | uuid    | Chave primária                       |
| `pedido_id`  | uuid    | ID do pedido (estrangeiro)           |
| `produto_id` | uuid    | ID do produto (estrangeiro)          |
| `stop_id`    | integer | Ordem de entrega (1, 2, 3...) - LIFO |
| `quantidade` | integer | Quantidade do produto                |

### historico_carregamentos (carregamentos)

| Coluna                 | Tipo      | Descrição                                                                        |
| ---------------------- | --------- | -------------------------------------------------------------------------------- |
| `id`                   | uuid      | Identificador da viagem/carregamento.                                            |
| `id_veiculo`           | uuid      | FK para a tabela de veículos.                                                    |
| `lista_produtos_json`  | JSON      | Salva a relação final: produto + posição (X, Y, Z) + Rotação (rotX, rotY, rotZ). |
| `ocupacao_final`       | Decimal   | Porcentagem de cubagem atingida.                                                 |
| `data_geracao_roteiro` | Timestamp | Quando o cálculo foi executado.                                                  |
| `status_avaria`        | Boolean   | Se houve danos informados após a entrega (para retroalimentar o sistema).        |
