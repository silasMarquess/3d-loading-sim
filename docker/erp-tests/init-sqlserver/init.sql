-- Script de inicialização SQL Server
CREATE DATABASE erp_vendas_db;
GO

USE erp_vendas_db;
GO

CREATE TABLE Clientes (
    ClienteID VARCHAR(50) PRIMARY KEY,
    RazaoSocial VARCHAR(255) NOT NULL,
    Documento VARCHAR(20)
);
GO

CREATE TABLE Produtos (
    ProdutoID VARCHAR(50) PRIMARY KEY,
    Descricao VARCHAR(255) NOT NULL
);
GO

CREATE TABLE Orders (
    OrderID INT IDENTITY(1,1) PRIMARY KEY,
    OrderDate DATETIME NOT NULL,
    ClienteID VARCHAR(50) NOT NULL,
    Status VARCHAR(50) NOT NULL,
    Notes NVARCHAR(MAX),
    FOREIGN KEY (ClienteID) REFERENCES Clientes(ClienteID)
);
GO

CREATE TABLE OrderLines (
    LineID INT IDENTITY(1,1) PRIMARY KEY,
    OrderID INT NOT NULL,
    ProdutoID VARCHAR(50) NOT NULL,
    Qty INT NOT NULL,
    FOREIGN KEY (OrderID) REFERENCES Orders(OrderID),
    FOREIGN KEY (ProdutoID) REFERENCES Produtos(ProdutoID)
);
GO

-- Inserindo Clientes que já temos na base local 3D-Loading
INSERT INTO Clientes (ClienteID, RazaoSocial) VALUES 
('88e9b983-d117-4517-b47f-0e78f30ad1c4', 'Feirão dos Moveis Magazine'),
('9a0b11c1-5e32-4e09-99a8-ba6e884d5049', 'Armazém Matheus'),
('90189bfc-6d47-4581-a058-641c5f541443', 'Client Test');
GO

-- Inserindo Produtos que já temos na base local 3D-Loading
INSERT INTO Produtos (ProdutoID, Descricao) VALUES 
('8d679cd8-1c69-41d8-a82b-8242d67bb04f', 'COLCHAO PRIME D-18 0,70 X 1,50 X 0,14'),
('f4989129-6d88-4e07-bc0f-fd1890bd82a3', 'COLCHAO PRIME D-18 0,70 X 1,30 X 0,10'),
('e921d624-2af6-4929-b101-316f02e0eeb4', 'COLCHAO PRIME D-18 0,60 X 1,30 X 0,10');
GO

-- Inserindo Pedidos Fictícios
INSERT INTO Orders (OrderDate, ClienteID, Status, Notes) VALUES
(GETDATE(), '88e9b983-d117-4517-b47f-0e78f30ad1c4', 'LIBERADO', 'Carga fragil'),
(GETDATE(), '9a0b11c1-5e32-4e09-99a8-ba6e884d5049', 'EM ANALISE', 'Confirmar cor');
GO

-- Inserindo Itens dos Pedidos Fictícios
INSERT INTO OrderLines (OrderID, ProdutoID, Qty) VALUES
(1, '8d679cd8-1c69-41d8-a82b-8242d67bb04f', 15),
(1, 'e921d624-2af6-4929-b101-316f02e0eeb4', 8),
(2, 'f4989129-6d88-4e07-bc0f-fd1890bd82a3', 12);
GO
