-- Script de inicialização MySQL
CREATE DATABASE IF NOT EXISTS erp_vendas;
USE erp_vendas;

CREATE TABLE tb_cliente (
    cod_cliente VARCHAR(50) PRIMARY KEY,
    razao_social VARCHAR(255) NOT NULL,
    cnpj VARCHAR(20)
);

CREATE TABLE tb_produto (
    cod_produto VARCHAR(50) PRIMARY KEY,
    nome_produto VARCHAR(255) NOT NULL
);

CREATE TABLE tb_pedido (
    num_pedido INT AUTO_INCREMENT PRIMARY KEY,
    data_emissao DATETIME NOT NULL,
    cod_cliente VARCHAR(50) NOT NULL,
    status_pedido VARCHAR(50) NOT NULL,
    observacoes TEXT,
    FOREIGN KEY (cod_cliente) REFERENCES tb_cliente(cod_cliente)
);

CREATE TABLE tb_pedido_item (
    id_item INT AUTO_INCREMENT PRIMARY KEY,
    num_pedido INT NOT NULL,
    cod_produto VARCHAR(50) NOT NULL,
    qtde INT NOT NULL,
    FOREIGN KEY (num_pedido) REFERENCES tb_pedido(num_pedido),
    FOREIGN KEY (cod_produto) REFERENCES tb_produto(cod_produto)
);

-- Inserindo Clientes que já temos na base local 3D-Loading
INSERT INTO tb_cliente (cod_cliente, razao_social) VALUES 
('88e9b983-d117-4517-b47f-0e78f30ad1c4', 'Feirão dos Moveis Magazine'),
('9a0b11c1-5e32-4e09-99a8-ba6e884d5049', 'Armazém Matheus'),
('90189bfc-6d47-4581-a058-641c5f541443', 'Client Test');

-- Inserindo Produtos que já temos na base local 3D-Loading
INSERT INTO tb_produto (cod_produto, nome_produto) VALUES 
('8d679cd8-1c69-41d8-a82b-8242d67bb04f', 'COLCHAO PRIME D-18 0,70 X 1,50 X 0,14'),
('f4989129-6d88-4e07-bc0f-fd1890bd82a3', 'COLCHAO PRIME D-18 0,70 X 1,30 X 0,10'),
('e921d624-2af6-4929-b101-316f02e0eeb4', 'COLCHAO PRIME D-18 0,60 X 1,30 X 0,10');

-- Inserindo Pedidos Fictícios
INSERT INTO tb_pedido (data_emissao, cod_cliente, status_pedido, observacoes) VALUES
(NOW(), '88e9b983-d117-4517-b47f-0e78f30ad1c4', 'APROVADO', 'Entregar urgente'),
(NOW(), '9a0b11c1-5e32-4e09-99a8-ba6e884d5049', 'PENDENTE', 'Aguardando financeiro');

-- Inserindo Itens dos Pedidos Fictícios
INSERT INTO tb_pedido_item (num_pedido, cod_produto, qtde) VALUES
(1, '8d679cd8-1c69-41d8-a82b-8242d67bb04f', 10),
(1, 'f4989129-6d88-4e07-bc0f-fd1890bd82a3', 5),
(2, 'e921d624-2af6-4929-b101-316f02e0eeb4', 20);
