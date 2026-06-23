BEGIN;

-- 1. Atualizar o projeto principal
UPDATE projects 
SET 
  title = 'App de Tarefas com LocalStorage (Vanilla JS)',
  description = 'Crie um aplicativo moderno e responsivo de gerenciamento de tarefas (To-Do List) usando HTML, CSS e JavaScript puro (Vanilla JS). Aprenda a manipular o DOM, gerenciar eventos e persistir dados no navegador do usuário utilizando a API do LocalStorage.',
  build_desc = 'Você construirá uma interface rica com suporte a: adicionar novas tarefas (com validação para não permitir strings vazias), marcar tarefas como concluídas, excluir itens e filtrar por status (Todas, Ativas, Concluídas). O layout será responsivo, desenvolvido com CSS Flexbox, e oferecerá feedback visual através de animações.',
  time_est = '3-5 horas',
  prereqs = 'HTML e CSS básicos, e fundamentos de JavaScript (Funções, Arrays e Objetos).'
WHERE id = 1;

-- 2. Limpar os dados antigos para evitar duplicação ou conflitos
DELETE FROM project_tags WHERE project_id = 1;
DELETE FROM project_concepts WHERE project_id = 1;
DELETE FROM project_steps WHERE project_id = 1;
DELETE FROM project_code_snippets WHERE project_id = 1;
DELETE FROM project_challenges WHERE project_id = 1;

-- 3. Inserir Tags
INSERT INTO project_tags (project_id, tag) VALUES
(1, 'javascript'), (1, 'html'), (1, 'css'), (1, 'dom'), (1, 'localstorage');

-- 4. Inserir Conceitos
INSERT INTO project_concepts (project_id, concept) VALUES
(1, 'Manipulação Dinâmica do DOM'),
(1, 'Escuta de Eventos (Event Listeners)'),
(1, 'Serialização de Dados (JSON.stringify e JSON.parse)'),
(1, 'Persistência no Navegador (LocalStorage)'),
(1, 'Delegação de Eventos (Event Delegation)');

-- 5. Inserir Passos do Guia (para o aluno submeter arquivos em cada passo)
INSERT INTO project_steps (project_id, step_order, title, description) VALUES
(1, 1, 'Estrutura Básica (HTML)', 'Crie o arquivo `index.html`. Monte a semântica básica com um `<header>`, um `<form>` contendo um campo de texto e um botão de adicionar, e uma lista `<ul>` ou `<div>` vazia que servirá de container para as tarefas.'),
(1, 2, 'Estilização Moderna (CSS)', 'Crie o `style.css`. Defina as cores primárias em variáveis CSS (`:root`). Estilize o formulário para ficar alinhado com Flexbox. Crie também a classe `.completed` para riscar o texto das tarefas concluídas e aplique algumas transições suaves (`transition: 0.3s`).'),
(1, 3, 'Adição de Tarefas (JavaScript)', 'Crie o `app.js`. Adicione um `addEventListener` de "submit" no formulário. Previne o recarregamento da página com `e.preventDefault()`, capture o texto digitado e crie um novo objeto de tarefa `{ id, text, completed: false }`. Renderize isso no HTML usando `document.createElement`.'),
(1, 4, 'Persistência de Dados (LocalStorage)', 'Crie duas funções essenciais: `saveTasks()` que usa `JSON.stringify` para salvar a lista no `localStorage.setItem()`, e `loadTasks()` que usa `JSON.parse` para ler de `localStorage.getItem()`. Chame a função de load logo que o app iniciar.'),
(1, 5, 'Conclusão e Exclusão', 'Adicione dois botões dentro de cada tarefa (concluir e excluir). Ao invés de um event listener por botão, tente usar "Delegação de Eventos" na lista `<ul>` e identifique se o clique foi em "concluir" ou "excluir". Atualize o array de tarefas, re-renderize a lista e chame a função de salvar no LocalStorage.'),
(1, 6, 'Filtros de Interface e Polimento', 'Adicione botões (Todas, Ativas, Concluídas) acima ou abaixo da lista. Implemente a lógica para que, ao clicar, apenas as tarefas com o estado correspondente fiquem visíveis (você pode esconder as outras usando `display: none` ou usando `array.filter` na hora de renderizar).');

-- 6. Inserir Snippets de Código
INSERT INTO project_code_snippets (project_id, filename, language, code, order_idx) VALUES
(1, 'index.html', 'html', '<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>App de Tarefas</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="container">
    <h1>Minhas Tarefas</h1>
    <form id="todo-form">
      <input type="text" id="todo-input" placeholder="O que você precisa fazer?" required>
      <button type="submit">Adicionar</button>
    </form>
    <ul id="todo-list"></ul>
  </div>
  <script src="app.js"></script>
</body>
</html>', 0),
(1, 'app.js', 'javascript', '// Exemplo de inicialização da lógica
const todoForm = document.getElementById(''todo-form'');
const todoInput = document.getElementById(''todo-input'');
const todoList = document.getElementById(''todo-list'');

let tasks = JSON.parse(localStorage.getItem(''tasks'')) || [];

function saveTasks() {
  localStorage.setItem(''tasks'', JSON.stringify(tasks));
}

function renderTasks() {
  todoList.innerHTML = '''';
  tasks.forEach(task => {
    // ... lógica de criação do elemento `li`
  });
}

// Escuta o evento de submit do formulário
todoForm.addEventListener(''submit'', (e) => {
  e.preventDefault();
  // ... lógica de adição de tarefa
});', 1);

-- 7. Inserir Desafios (Challenges)
INSERT INTO project_challenges (project_id, title, description) VALUES
(1, 'Tema Escuro (Dark Mode)', 'Adicione um botão no topo da página que alterne uma classe "dark-theme" no elemento `<body>`. Salve a preferência do usuário no LocalStorage para que o tema permaneça mesmo ao recarregar a página.'),
(1, 'Drag & Drop', 'Implemente a funcionalidade de reordenar as tarefas utilizando a API nativa de Drag and Drop do HTML5. Você precisará de atributos como `draggable="true"` e os eventos `dragstart`, `dragover` e `drop`.');

COMMIT;
