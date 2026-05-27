# Arquivos de Teste — Módulo de Importação

Todos os arquivos usam **separador ponto e vírgula (`;`)** — selecione **"Ponto e vírgula ( ; ) — Excel PT-BR"** no passo 1 do wizard.

---

## 👥 Clientes

### `clientes_01_validos.csv`
- **25 clientes** com todos os campos preenchidos corretamente
- Representa todos os estados brasileiros
- **Resultado esperado:** 100% válidos ✅

### `clientes_02_sem_erp.csv`
- **15 clientes** válidos MAS sem código ERP
- **Resultado esperado:** 100% com ⚠️ aviso de possível duplicata em re-importações

### `clientes_03_erros_variados.csv`
- Nome vazio (erro)
- Lat/Lng com texto não numérico (erro)
- Coordenadas fora do Brasil (lat=99, lng=-199)
- Nome com espaços em branco apenas
- Campo lat zerado (`0;0`)
- ERP duplicado na mesma planilha (CLI117 aparece duas vezes)
- Linha completamente vazia
- **Resultado esperado:** Mix de válidos, avisos e erros

### `clientes_04_exportacao_erp_real.csv`
- Simula exportação real de ERP com todas as situações misturadas
- Alguns com ERP, outros sem
- Lat/Lng com vírgula como decimal (ex: `-26,9055`)
- Nome com `&` e acentos
- ERP duplicado (CLI209)
- Coordenadas em texto
- **Resultado esperado:** ~50% válidos, ~25% avisos, ~25% erros

---

## 📦 Produtos

### `produtos_01_dimensoes_cm_separadas.csv`
- **30 produtos** completos com dimensões em colunas separadas **em cm**
- Colchões, bases box, travesseiros, protetores
- **Configuração:** Nenhuma especial (cm é o padrão)
- **Resultado esperado:** 100% válidos ✅

### `produtos_02_dimensoes_metros.csv`
- **25 produtos** com dimensões **em metros** (ex: `1,88` ao invés de `188`)
- **Configuração obrigatória:** Unidade de dimensões → **m**
- Verifica se `1,88 m → 188 cm`, `0,78 m → 78 cm` etc.
- **Resultado esperado:** 100% válidos após configurar unidade ✅

### `produtos_03_dimensoes_milimetros.csv`
- **14 produtos** com dimensões **em milímetros** (ex: `1880` ao invés de `188`)
- **Configuração obrigatória:** Unidade de dimensões → **mm** (÷10)
- Verifica se `1880 mm → 188 cm`, `780 mm → 78 cm` etc.
- **Resultado esperado:** 100% válidos após configurar unidade ✅

### `produtos_04_desc_LxCxA_metros.csv`
- **38 produtos** de colchões com dimensões **embutidas na descrição**
- Formato: `COLCHAO CASAL D-33 1,38 X 1,88 X 0,25` (Largura × Comprimento × Altura)
- **Configuração obrigatória:**
  - ✅ Ativar "Extrair dimensões da descrição"
  - Ordem: **L×C×A** (Larg × Comp × Alt — padrão colchões BR)
- **Resultado esperado:** ~95% válidos, ~5% sem dimensão identificável ✅

### `produtos_05_desc_CxLxA_cm_moveis.csv`
- **22 produtos** de móveis com dimensões na descrição em **cm** (valores maiores)
- Formato: `ESTANTE 80 X 200 X 30` (Comprimento × Largura × Altura)
- **Configuração obrigatória:**
  - ✅ Ativar "Extrair dimensões da descrição"
  - Ordem: **C×L×A** (padrão)
- **Resultado esperado:** 100% válidos ✅

### `produtos_06_desc_formatos_variados.csv`
- Testa robustez do parser contra múltiplos formatos:
  - Separador `POR` (ex: `0,78 POR 1,88 POR 0,22`)
  - Sem espaços (`1.38x1.88x0.25`)
  - Múltiplos espaços (`1,38  X  1,88  X  0,30`)
  - Mistura maiúsculo/minúsculo (`X` e `x`)
  - Ponto e vírgula misturados (`1,38 X 1.88 X 0,25`)
  - Números com 3 casas decimais (`1,380 X 1,880 X 0,250`)
  - Inteiros (`138 X 188 X 25`)
  - Sufixo ` CM` na string
  - Produto sem dimensão detectável
  - Descrição vazia
- **Resultado esperado:** A maioria válidos, 2 com erro (sem dims e desc vazia)

### `produtos_07_erros_completos.csv`
- Cobre TODOS os tipos de erro possíveis:
  - Descrição vazia
  - Dimensão = 0 (comprimento, largura ou altura)
  - Peso = 0
  - Peso negativo
  - Texto onde deveria ser número
  - Campo altura/largura/peso em branco
  - Dimensão negativa
  - Vírgula BR em campos numéricos (`1,88` em campo de cm)
  - Linha completamente vazia
- **Resultado esperado:** Mix de ~5 válidos, ~3 avisos (sem SKU), ~17 erros

### `produtos_08_exportacao_erp_real.csv`
- Simula exportação real de ERP com **mistura completa**:
  - Alguns produtos com dimensões na descrição E nas colunas
  - Produtos sem SKU
  - Produtos com erro de peso
  - Dimensão zero
  - Produto novo sem dimensões ainda cadastradas
- **Resultado esperado:** Mix realista de válidos, avisos e erros

---

## 🚚 Veículos

### `veiculos_01_frota_padrao.csv`
- **15 veículos** comuns da frota brasileira com todos os campos
- Inclui: Sprinter, VUC, Toco, Truck, Bitruck, Carreta, Frigorífico
- **Resultado esperado:** 100% válidos ✅

### `veiculos_02_erros_variados.csv`
- Descrição vazia (erro)
- Dimensão zero (erro)
- Capacidade negativa (erro)
- Texto onde deveria ser número
- Linha completamente vazia
- Dimensões em metros sem configurar unidade (ficará errado — para testar detecção)
- Capacidade ausente (opcional — sem erro)
- **Resultado esperado:** ~4 válidos, ~1 aviso, ~10 erros

### `veiculos_03_dimensoes_metros.csv`
- **9 veículos** com dimensões **em metros** (ex: `4,00` ao invés de `400`)
- **Configuração obrigatória:** Unidade de dimensões → **m**
- **Resultado esperado:** 100% válidos após configurar unidade ✅

---

## 🧪 Roteiro de Testes Sugerido

### Teste 1 — Caminho Feliz
1. `clientes_01_validos.csv` → tudo verde
2. `produtos_01_dimensoes_cm_separadas.csv` → tudo verde
3. `veiculos_01_frota_padrao.csv` → tudo verde

### Teste 2 — Conversão de Unidades
1. `produtos_02_dimensoes_metros.csv` → selecionar **m** → verificar `1,88 → 188 cm`
2. `produtos_03_dimensoes_milimetros.csv` → selecionar **mm** → verificar `1880 → 188 cm`
3. `veiculos_03_dimensoes_metros.csv` → selecionar **m**

### Teste 3 — Extração da Descrição (Colchões)
1. `produtos_04_desc_LxCxA_metros.csv`
2. Ativar "Extrair dimensões da descrição"
3. Selecionar ordem **L×C×A**
4. Verificar preview na tabela de auditoria
5. Editar manualmente linhas com erro

### Teste 4 — Robustez do Parser
1. `produtos_06_desc_formatos_variados.csv` com extração ativa
2. Verificar quais formatos o extrator detecta
3. Editar inline os que não foram detectados

### Teste 5 — Carga de Erros
1. `clientes_03_erros_variados.csv` → verificar classificação correta
2. `produtos_07_erros_completos.csv` → corrigir via edição inline
3. `veiculos_02_erros_variados.csv` → verificar erros

### Teste 6 — Simulação de Produção Real
1. `clientes_04_exportacao_erp_real.csv`
2. `produtos_08_exportacao_erp_real.csv`
3. Corrigir erros via edição inline e confirmar importação
