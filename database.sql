
IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = 'AcademicScheduler')
    CREATE DATABASE AcademicScheduler;
GO
USE AcademicScheduler;
GO
 

IF OBJECT_ID('StudentAlert','U')    IS NOT NULL DROP TABLE StudentAlert;
IF OBJECT_ID('Alert','U')           IS NOT NULL DROP TABLE Alert;
IF OBJECT_ID('QuizAttempt','U')     IS NOT NULL DROP TABLE QuizAttempt;
IF OBJECT_ID('QuizQuestion','U')    IS NOT NULL DROP TABLE QuizQuestion;
IF OBJECT_ID('Quiz','U')            IS NOT NULL DROP TABLE Quiz;
IF OBJECT_ID('TaskFile','U')        IS NOT NULL DROP TABLE TaskFile;
IF OBJECT_ID('Task','U')            IS NOT NULL DROP TABLE Task;
IF OBJECT_ID('Enrollment','U')      IS NOT NULL DROP TABLE Enrollment;
IF OBJECT_ID('Course','U')          IS NOT NULL DROP TABLE Course;
IF OBJECT_ID('Student','U')         IS NOT NULL DROP TABLE Student;
IF OBJECT_ID('Teacher','U')         IS NOT NULL DROP TABLE Teacher;
GO
 

 
CREATE TABLE Teacher (
    T_ID        INT IDENTITY(1,1) PRIMARY KEY,
    Name        NVARCHAR(100)  NOT NULL,
    Email       NVARCHAR(150)  NOT NULL UNIQUE,
    Dept        NVARCHAR(100),
    Password    NVARCHAR(255)  NOT NULL
);
 
CREATE TABLE Student (
    S_ID        INT IDENTITY(1,1) PRIMARY KEY,
    Name        NVARCHAR(100)  NOT NULL,
    Email       NVARCHAR(150)  NOT NULL UNIQUE,
    Dept        NVARCHAR(100),
    Sem         INT,
    Password    NVARCHAR(255)  NOT NULL
);
 
CREATE TABLE Course (
    C_ID        INT IDENTITY(1,1) PRIMARY KEY,
    CName       NVARCHAR(150)  NOT NULL,
    T_ID        INT NOT NULL REFERENCES Teacher(T_ID) ON DELETE CASCADE
);
 
CREATE TABLE Enrollment (
    S_ID        INT NOT NULL REFERENCES Student(S_ID) ON DELETE CASCADE,
    C_ID        INT NOT NULL REFERENCES Course(C_ID) ON DELETE CASCADE,
    PRIMARY KEY (S_ID, C_ID)
);
 
CREATE TABLE Task (
    Task_ID     INT IDENTITY(1,1) PRIMARY KEY,
    Title       NVARCHAR(200)  NOT NULL,
    StartTime   DATETIME2      NOT NULL,
    EndTime     DATETIME2      NOT NULL,
    Completed   BIT            NOT NULL DEFAULT 0,
    C_ID        INT NOT NULL REFERENCES Course(C_ID) ON DELETE CASCADE
);
 
CREATE TABLE TaskFile (
    F_ID        INT IDENTITY(1,1) PRIMARY KEY,
    Task_ID     INT NOT NULL REFERENCES Task(Task_ID) ON DELETE CASCADE,
    FileName    NVARCHAR(260)  NOT NULL,
    StoredPath  NVARCHAR(500)  NOT NULL
);
 
CREATE TABLE Alert (
    A_ID        INT IDENTITY(1,1) PRIMARY KEY,
    Task1_ID    INT NOT NULL REFERENCES Task(Task_ID),
    Task2_ID    INT NOT NULL REFERENCES Task(Task_ID),
    A_Msg       NVARCHAR(500),
    A_Date      DATETIME2 NOT NULL DEFAULT GETDATE()
);
 
CREATE TABLE StudentAlert (
    S_ID        INT NOT NULL REFERENCES Student(S_ID) ON DELETE CASCADE,
    A_ID        INT NOT NULL REFERENCES Alert(A_ID) ON DELETE CASCADE,
    PRIMARY KEY (S_ID, A_ID)
);
 
CREATE TABLE Quiz (
    Q_ID        INT IDENTITY(1,1) PRIMARY KEY,
    QuizName    NVARCHAR(200)  NOT NULL,
    Duration    INT            NOT NULL,   -- minutes
    OpenAt      DATETIME2      NOT NULL,
    CloseAt     DATETIME2      NOT NULL,
    C_ID        INT NOT NULL REFERENCES Course(C_ID) ON DELETE CASCADE
);
 
CREATE TABLE QuizQuestion (
    QQ_ID       INT IDENTITY(1,1) PRIMARY KEY,
    Q_ID        INT NOT NULL REFERENCES Quiz(Q_ID) ON DELETE CASCADE,
    Question    NVARCHAR(500)  NOT NULL,
    OptionA     NVARCHAR(200)  NOT NULL,
    OptionB     NVARCHAR(200)  NOT NULL,
    OptionC     NVARCHAR(200)  NOT NULL,
    OptionD     NVARCHAR(200)  NOT NULL,
    CorrectOpt  CHAR(1)        NOT NULL CHECK (CorrectOpt IN ('a','b','c','d'))
);
 


GO
 

 

INSERT INTO Teacher (Name, Email, Dept, Password) VALUES
('Ms. Johnson',   'Johnson@nitte.edu.in',   'Computer Science', 'john123'),
('Dr. Rao',       'drao@nitte.edu.in',       'Mathematics',      'rao123'),
('Prof. Sharma',  'psharma@nitte.edu.in',    'Physics',          'sharma123');
 
INSERT INTO Student (Name, Email, Dept, Sem, Password) VALUES
('Alex',     'alex@nmamit.in',  'Computer Science', 5, 'alex123'),
('Priya',    'priya@nmamit.in',    'Computer Science', 5, 'priya123'),
('Rahul',    'rahul@nmamit.in',    'Mathematics',      3, 'rahul123'),
('Sneha',    'sneha@nmamit.in',    'Physics',          4, 'sneha123');
 
INSERT INTO Course (CName, T_ID) VALUES
('Data Structures',       1),
('Operating Systems',     1),
('Calculus II',           2),
('Quantum Mechanics',     3);
 
INSERT INTO Enrollment (S_ID, C_ID) VALUES
(1, 1), (1, 2),
(2, 1), (2, 2),
(3, 3),
(4, 4);
 
INSERT INTO Task (Title, StartTime, EndTime, Completed, C_ID) VALUES
('Submit DS Assignment',         '2025-04-18 09:00', '2025-04-20 23:59', 0, 1),
('OS Lab Report',                '2025-04-19 08:00', '2025-04-21 17:00', 0, 2),
('Calculus Problem Set 3',       '2025-04-17 10:00', '2025-04-22 23:59', 0, 3),
('Quantum Mechanics Quiz Prep',  '2025-04-20 09:00', '2025-04-23 23:59', 0, 4),
('DS Mid-term Review',           '2025-04-19 14:00', '2025-04-21 16:00', 0, 1);  
 
INSERT INTO Alert (Task1_ID, Task2_ID, A_Msg, A_Date) VALUES
(2, 5, 'OS Lab Report overlaps with DS Mid-term Review', GETDATE());
 
INSERT INTO StudentAlert (S_ID, A_ID) VALUES (1, 1), (2, 1);
 
INSERT INTO Quiz (QuizName, Duration, OpenAt, CloseAt, C_ID) VALUES
('DS Mid Term',       30, '2025-04-20 09:00', '2025-04-20 11:00', 1),
('OS Chapter 4 Quiz', 20, '2025-04-25 10:00', '2025-04-25 11:00', 2),
('Calculus Quiz 1',   25, '2025-04-18 14:00', '2025-04-18 16:00', 3);
 

INSERT INTO QuizQuestion (Q_ID, Question, OptionA, OptionB, OptionC, OptionD, CorrectOpt) VALUES
(1, 'What is the time complexity of binary search?',
    'O(n)', 'O(log n)', 'O(n log n)', 'O(1)', 'b'),
(1, 'Which data structure uses LIFO?',
    'Queue', 'Heap', 'Stack', 'Tree', 'c'),
(1, 'AVL tree is a type of?',
    'Graph', 'Self-balancing BST', 'Heap', 'Hash table', 'b');
 
INSERT INTO QuizQuestion (Q_ID, Question, OptionA, OptionB, OptionC, OptionD, CorrectOpt) VALUES
(2, 'What does CPU scheduling decide?',
    'Memory allocation', 'Which process runs next', 'File I/O order', 'Network routing', 'b'),
(2, 'Round Robin scheduling uses a?',
    'Priority queue', 'Time quantum', 'Stack', 'Semaphore', 'b');
 

INSERT INTO QuizQuestion (Q_ID, Question, OptionA, OptionB, OptionC, OptionD, CorrectOpt) VALUES
(3, 'Derivative of sin(x) is?',
    '-cos(x)', 'cos(x)', 'tan(x)', '-sin(x)', 'b'),
(3, 'Integral of x^2 dx is?',
    'x^3', 'x^3/3 + C', '2x', 'x^2/2 + C', 'b');
 
GO
 

SELECT 'Teachers'      AS [Table], COUNT(*) AS Rows FROM Teacher   UNION ALL
SELECT 'Students',      COUNT(*) FROM Student  UNION ALL
SELECT 'Courses',       COUNT(*) FROM Course   UNION ALL
SELECT 'Tasks',         COUNT(*) FROM Task     UNION ALL
SELECT 'Quizzes',       COUNT(*) FROM Quiz     UNION ALL
SELECT 'QuizQuestions', COUNT(*) FROM QuizQuestion;
GO

EXEC sys.sp_readerrorlog 0, 1, N'listening';
SELECT DISTINCT local_net_address, local_tcp_port 
FROM sys.dm_exec_connections;

select @@VERSION

USE master;


EXEC xp_instance_regwrite 
  N'HKEY_LOCAL_MACHINE', 

  N'Software\Microsoft\MSSQLServer\MSSQLServer', 
  N'LoginMode', 
  REG_DWORD, 
  2;

  ALTER LOGIN sa ENABLE;
ALTER LOGIN sa WITH PASSWORD = 'Admin123!';