require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

const { pool, query, getClient } = require('../config/database');

/*
 * Each project is seeded WITHOUT author. Teachers can claim them via
 * POST /api/teacher/projects/:id/claim or admin can assign via
 * PATCH /api/projects/:id/author. The seed is idempotent by title:
 * existing titles are skipped.
 */

const PROJECTS = [
  // ─────────────────────────────────────────────────────
  {
    title: 'Calculadora Web Interativa',
    description: 'Construa uma calculadora funcional com operações básicas, histórico de cálculos e suporte a teclado.',
    build_desc: 'Você criará uma SPA que aceita entradas via mouse e teclado, mostra o resultado em tempo real, mantém um histórico das últimas operações e permite copiar resultados.',
    icon: '🧮', difficulty: 'beginner', language: 'javascript', category: 'web',
    time_est: '4-6 horas', prereqs: 'HTML, CSS básicos e fundamentos de JavaScript', is_featured: true,
    tags: ['javascript', 'dom', 'html', 'css'],
    concepts: ['Manipulação do DOM', 'Event Listeners', 'Operações Matemáticas', 'Estado da Aplicação'],
    steps: [
      { title: 'Estrutura HTML e estilização',
        description: 'Crie o layout da calculadora com botões para dígitos 0-9, operadores (+, -, *, /), igual e limpar. Use CSS Grid para o teclado numérico e flexbox para o display.' },
      { title: 'Captura de eventos dos botões',
        description: 'Adicione event listeners a cada botão que atualizem um estado interno (string em construção). Renderize esse estado no display após cada clique.' },
      { title: 'Avaliação da expressão',
        description: 'Ao pressionar igual, faça parsing seguro da expressão (sem eval direto) e mostre o resultado. Trate divisão por zero e expressões inválidas.' },
      { title: 'Suporte ao teclado e histórico',
        description: 'Adicione listeners de keydown para mapear teclas numéricas/operadores. Salve as últimas 5 operações em um array exibido lateralmente.' },
    ],
    code: [
      { filename: 'index.html', language: 'html', code:
`<div class="calc">
  <div class="display" id="display">0</div>
  <div class="keys">
    <button data-key="C">C</button>
    <button data-key="/">/</button>
    <button data-key="*">*</button>
    <button data-key="-">-</button>
    <!-- ... outros botões ... -->
    <button data-key="=" class="eq">=</button>
  </div>
</div>` },
      { filename: 'calculator.js', language: 'javascript', code:
`let expr = '';
const display = document.getElementById('display');
document.querySelectorAll('[data-key]').forEach(btn =>
  btn.addEventListener('click', () => handleKey(btn.dataset.key))
);

function handleKey(k) {
  if (k === 'C') { expr = ''; render(); return; }
  if (k === '=') { evaluate(); return; }
  expr += k;
  render();
}

function evaluate() {
  try { expr = String(safeEval(expr)); }
  catch { expr = 'Erro'; }
  render();
}
function render() { display.textContent = expr || '0'; }` },
    ],
    challenges: [
      { title: 'Suporte a parênteses',
        description: 'Estenda o parser para aceitar parênteses com precedência correta de operadores.' },
      { title: 'Tema claro/escuro',
        description: 'Implemente um toggle de tema persistido em localStorage.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'Pedra, Papel e Tesoura',
    description: 'Jogo clássico contra a máquina com placar persistente e animações de revelação.',
    build_desc: 'Construa um jogo onde o usuário escolhe pedra, papel ou tesoura. A máquina sorteia sua jogada, ambas as escolhas são reveladas com animação e o placar é mantido entre partidas usando localStorage.',
    icon: '✂️', difficulty: 'beginner', language: 'javascript', category: 'games',
    time_est: '2-3 horas', prereqs: 'HTML, CSS e JavaScript básico',
    tags: ['javascript', 'jogos', 'localstorage', 'animations'],
    concepts: ['Sorteio aleatório (Math.random)', 'Lógica de comparação', 'Persistência local', 'Animações CSS'],
    steps: [
      { title: 'Layout do jogo',
        description: 'Crie três botões para as escolhas do jogador, dois containers para as jogadas reveladas e um placar (Você x Máquina).' },
      { title: 'Sorteio e comparação',
        description: 'Implemente a função que sorteia a jogada da máquina (0=pedra, 1=papel, 2=tesoura) e a função que decide o vencedor de uma rodada.' },
      { title: 'Animação de revelação',
        description: 'Antes de mostrar o resultado, mostre uma contagem regressiva de 3,2,1 com transição CSS. Em seguida revele as jogadas com um pequeno bounce.' },
      { title: 'Persistência do placar',
        description: 'Salve vitórias/derrotas/empates em localStorage e restaure ao recarregar. Adicione um botão "Resetar placar".' },
    ],
    code: [
      { filename: 'game.js', language: 'javascript', code:
`const CHOICES = ['pedra', 'papel', 'tesoura'];
const WIN = { pedra: 'tesoura', papel: 'pedra', tesoura: 'papel' };

function play(playerChoice) {
  const cpu = CHOICES[Math.floor(Math.random() * 3)];
  if (playerChoice === cpu) return 'empate';
  return WIN[playerChoice] === cpu ? 'vitoria' : 'derrota';
}` },
    ],
    challenges: [
      { title: 'Modo "melhor de 5"',
        description: 'Adicione modo de partida em que vence quem fizer 3 pontos primeiro.' },
      { title: 'Versão estendida (Spock + Lagarto)',
        description: 'Implemente a variante de 5 opções com regras adicionais.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'Snake Game (Canvas)',
    description: 'Clássico jogo da cobrinha em HTML5 Canvas com aumento progressivo de dificuldade.',
    build_desc: 'Implemente o jogo da cobra usando Canvas 2D. A cobra cresce ao comer comida, a velocidade aumenta a cada 5 pontos, há detecção de colisão com paredes e consigo mesma, e o melhor placar é salvo localmente.',
    icon: '🐍', difficulty: 'intermediate', language: 'javascript', category: 'games',
    time_est: '6-8 horas', prereqs: 'JavaScript intermediário, noções de Canvas',
    tags: ['javascript', 'canvas', 'game-loop', 'jogos'],
    concepts: ['Canvas 2D rendering', 'Game loop com requestAnimationFrame', 'Detecção de colisão', 'Input handling'],
    steps: [
      { title: 'Setup do canvas e grade',
        description: 'Crie um canvas 400x400 dividido em uma grade de 20x20 células. Renderize uma cobra inicial de 3 segmentos no centro.' },
      { title: 'Movimento e controles',
        description: 'Implemente o game loop. A cada tick a cobra move uma célula na direção atual. Capture setas/WASD para alterar direção (sem permitir retorno imediato).' },
      { title: 'Comida e crescimento',
        description: 'Spawn de comida em célula aleatória vazia. Quando a cabeça colide com a comida, o último segmento é mantido (cobra cresce) e nova comida aparece.' },
      { title: 'Colisões e game over',
        description: 'Detecte colisão da cabeça com paredes ou com o próprio corpo. Mostre tela de "Game Over" com pontuação final e botão para reiniciar.' },
      { title: 'Dificuldade progressiva e high score',
        description: 'Diminua o intervalo do tick a cada 5 pontos. Salve o melhor placar em localStorage e exiba na tela.' },
    ],
    code: [
      { filename: 'snake.js', language: 'javascript', code:
`const CELL = 20;
let snake = [{ x: 10, y: 10 }];
let dir = { x: 1, y: 0 };
let food = randomCell();

function tick() {
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
  if (collidesWall(head) || collidesSelf(head)) return gameOver();
  snake.unshift(head);
  if (head.x === food.x && head.y === food.y) food = randomCell();
  else snake.pop();
  draw();
}` },
    ],
    challenges: [
      { title: 'Power-ups',
        description: 'Adicione comidas especiais com efeitos: 2x pontos, encurtar cobra, congelar velocidade.' },
      { title: 'Modo wrap-around',
        description: 'Modo onde paredes não matam: a cobra teleporta para o lado oposto.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'API REST de Tarefas (Flask)',
    description: 'API RESTful para gerenciar tarefas com persistência em SQLite, validação e testes.',
    build_desc: 'Construa uma API com endpoints CRUD para tarefas (criar, listar, atualizar status, deletar), persistência em SQLite via SQLAlchemy, validação de entrada e suite de testes com pytest.',
    icon: '✅', difficulty: 'intermediate', language: 'python', category: 'web',
    time_est: '8-10 horas', prereqs: 'Python básico, HTTP e JSON',
    tags: ['python', 'flask', 'sqlite', 'rest', 'api'],
    concepts: ['REST principles', 'Flask routing', 'SQLAlchemy ORM', 'HTTP status codes', 'Testes de integração'],
    steps: [
      { title: 'Setup do projeto e modelo',
        description: 'Inicialize um virtualenv, instale flask e flask-sqlalchemy. Crie o modelo Task com campos id, title, done (bool), created_at.' },
      { title: 'Endpoints CRUD',
        description: 'Implemente GET /tasks, POST /tasks, PATCH /tasks/<id>, DELETE /tasks/<id>. Retorne JSON com status apropriados (200, 201, 204, 404).' },
      { title: 'Validação e tratamento de erros',
        description: 'Valide o payload de POST (title obrigatório, string, max 200 chars). Retorne 400 com mensagem clara em caso de erro. Implemente handler global para 404.' },
      { title: 'Filtros e paginação',
        description: 'Adicione query params em GET /tasks: ?done=true|false e ?limit=N&offset=M. Retorne total + items.' },
      { title: 'Testes automatizados',
        description: 'Escreva testes com pytest cobrindo cada endpoint (caminho feliz + erro). Use um banco SQLite em memória para isolamento.' },
    ],
    code: [
      { filename: 'app.py', language: 'python', code:
`from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy

app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///tasks.db'
db = SQLAlchemy(app)

class Task(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    done = db.Column(db.Boolean, default=False)

@app.post('/tasks')
def create_task():
    data = request.get_json() or {}
    title = (data.get('title') or '').strip()
    if not title or len(title) > 200:
        return jsonify(error='title invalido'), 400
    t = Task(title=title)
    db.session.add(t); db.session.commit()
    return jsonify(id=t.id, title=t.title, done=t.done), 201` },
      { filename: 'test_app.py', language: 'python', code:
`def test_create_task(client):
    res = client.post('/tasks', json={'title': 'Estudar Flask'})
    assert res.status_code == 201
    assert res.json['title'] == 'Estudar Flask'

def test_create_invalid(client):
    res = client.post('/tasks', json={})
    assert res.status_code == 400` },
    ],
    challenges: [
      { title: 'Autenticação JWT',
        description: 'Adicione registro/login e proteja os endpoints com JWT, garantindo que cada usuário veja apenas suas tarefas.' },
      { title: 'Categorias e prazos',
        description: 'Estenda o modelo com category e due_date, e adicione filtro/ordenação por prazo.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'Algoritmos de Ordenação Comparados',
    description: 'Implemente e compare bubble sort, insertion sort, merge sort e quick sort com visualização.',
    build_desc: 'Você implementará os 4 algoritmos do zero, medirá o tempo de cada um em listas de tamanhos variados e gerará um gráfico comparativo de performance. A visualização animada das trocas é opcional.',
    icon: '📊', difficulty: 'intermediate', language: 'python', category: 'algorithms',
    time_est: '6-8 horas', prereqs: 'Estruturas de controle, recursão, listas',
    tags: ['python', 'algoritmos', 'big-o', 'sorting'],
    concepts: ['Complexidade assintótica', 'Algoritmos de divisão e conquista', 'Análise empírica de tempo', 'Recursão'],
    steps: [
      { title: 'Bubble sort e insertion sort',
        description: 'Implemente os dois algoritmos iterativos. Inclua docstrings explicando a complexidade O(n²) no pior e melhor caso.' },
      { title: 'Merge sort recursivo',
        description: 'Implemente merge sort com função auxiliar de merge. Garanta estabilidade (mantém ordem relativa de iguais).' },
      { title: 'Quick sort com pivô aleatório',
        description: 'Implemente quick sort escolhendo pivô aleatório para mitigar o pior caso. Não use a stdlib.' },
      { title: 'Benchmark e gráfico',
        description: 'Meça o tempo de cada algoritmo em listas de tamanho 100, 1k, 5k e 10k (use time.perf_counter). Gere um gráfico com matplotlib.' },
    ],
    code: [
      { filename: 'sorts.py', language: 'python', code:
`def merge_sort(arr):
    if len(arr) <= 1:
        return arr
    mid = len(arr) // 2
    left  = merge_sort(arr[:mid])
    right = merge_sort(arr[mid:])
    return _merge(left, right)

def _merge(a, b):
    out, i, j = [], 0, 0
    while i < len(a) and j < len(b):
        if a[i] <= b[j]:
            out.append(a[i]); i += 1
        else:
            out.append(b[j]); j += 1
    out.extend(a[i:]); out.extend(b[j:])
    return out` },
    ],
    challenges: [
      { title: 'Heap sort',
        description: 'Adicione heap sort ao benchmark e compare com quick sort em listas quase ordenadas.' },
      { title: 'Visualização animada',
        description: 'Crie uma animação das trocas usando matplotlib FuncAnimation ou pygame.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'Pilha e Fila com Linked List',
    description: 'Implemente as estruturas de dados clássicas pilha (LIFO) e fila (FIFO) usando lista encadeada.',
    build_desc: 'Construa do zero, sem usar coleções da stdlib, uma pilha e uma fila baseadas em nós encadeados. Inclua operações em O(1), iteração e suite de testes JUnit.',
    icon: '📚', difficulty: 'beginner', language: 'java', category: 'data-structures',
    time_est: '5-7 horas', prereqs: 'POO em Java, generics',
    tags: ['java', 'stack', 'queue', 'linked-list', 'oop'],
    concepts: ['Generics em Java', 'Lista encadeada', 'Invariantes de estrutura', 'Testes unitários com JUnit'],
    steps: [
      { title: 'Classe Node e estrutura base',
        description: 'Crie a classe genérica Node<T> com valor e referência para o próximo. Documente os invariantes (head/tail nunca apontam para nó descartado).' },
      { title: 'Pilha (LIFO)',
        description: 'Implemente push(T), pop(): T, peek(): T, size(): int e isEmpty(): boolean. Todas em O(1). Lance EmptyStackException ao popar vazia.' },
      { title: 'Fila (FIFO)',
        description: 'Implemente enqueue(T), dequeue(): T, peek(): T mantendo referências head e tail para O(1) em ambas as pontas.' },
      { title: 'Iteração e toString',
        description: 'Implemente Iterable<T> em ambas. Sobrescreva toString para facilitar debug ("[topo→base]" e "[início→fim]").' },
      { title: 'Testes JUnit',
        description: 'Cubra: push/pop em ordem correta, FIFO da fila, exceções em vazio, iteração, e tamanho após múltiplas operações.' },
    ],
    code: [
      { filename: 'Stack.java', language: 'java', code:
`public class Stack<T> implements Iterable<T> {
    private static class Node<T> { T value; Node<T> next; Node(T v) { value = v; } }
    private Node<T> top;
    private int size = 0;

    public void push(T value) {
        Node<T> n = new Node<>(value);
        n.next = top;
        top = n;
        size++;
    }

    public T pop() {
        if (top == null) throw new java.util.NoSuchElementException("Stack vazia");
        T v = top.value;
        top = top.next;
        size--;
        return v;
    }
}` },
    ],
    challenges: [
      { title: 'Fila de prioridade',
        description: 'Estenda a fila para aceitar elementos com prioridade, mantendo dequeue em O(log n) usando heap binário.' },
      { title: 'Persistência em arquivo',
        description: 'Adicione métodos saveToFile/loadFromFile usando serialização.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'Árvore Binária de Busca',
    description: 'Implemente uma BST com inserção, busca, remoção e travessias, e analise sua eficiência.',
    build_desc: 'Construa uma BST em C++ moderno com templates. Suporte inserção, busca, remoção (com os três casos), travessias (pré/in/pós-ordem) e cálculo de altura. Compare desempenho com vector ordenado.',
    icon: '🌳', difficulty: 'advanced', language: 'cpp', category: 'data-structures',
    time_est: '10-12 horas', prereqs: 'C++ intermediário, ponteiros, recursão, templates',
    tags: ['cpp', 'tree', 'bst', 'data-structures', 'recursion'],
    concepts: ['Ponteiros e ownership', 'Recursão sobre árvores', 'Caso da remoção (sucessor in-order)', 'Templates'],
    steps: [
      { title: 'Estrutura e inserção',
        description: 'Defina template<typename T> class BST com nó interno. Implemente insert(const T&) recursivo e iterativo. Mantenha contagem de nós.' },
      { title: 'Busca e travessias',
        description: 'Implemente contains(const T&) recursivo. Forneça travessias em pré/in/pós-ordem que recebem um callable (std::function ou template).' },
      { title: 'Remoção (três casos)',
        description: 'Implemente erase(const T&) cobrindo: folha, um filho, dois filhos (substituir por sucessor in-order). Documente cada caso.' },
      { title: 'Altura e balanceamento',
        description: 'Calcule height() recursivamente. Verifique se a árvore é balanceada (diferença de altura entre subárvores <= 1).' },
      { title: 'Benchmark vs vector',
        description: 'Compare busca/inserção contra um std::vector mantido ordenado, para 10k e 100k elementos. Discuta o impacto da inserção sequencial (BST degenerada).' },
    ],
    code: [
      { filename: 'bst.hpp', language: 'cpp', code:
`template <typename T>
class BST {
    struct Node {
        T value;
        std::unique_ptr<Node> left, right;
        Node(const T& v) : value(v) {}
    };
    std::unique_ptr<Node> root;
public:
    void insert(const T& v) { root = insertRec(std::move(root), v); }
private:
    std::unique_ptr<Node> insertRec(std::unique_ptr<Node> n, const T& v) {
        if (!n) return std::make_unique<Node>(v);
        if      (v < n->value) n->left  = insertRec(std::move(n->left),  v);
        else if (v > n->value) n->right = insertRec(std::move(n->right), v);
        return n;
    }
};` },
    ],
    challenges: [
      { title: 'AVL (auto-balanceada)',
        description: 'Estenda para AVL com rotações simples e duplas. Mantenha altura armazenada em cada nó.' },
      { title: 'Serialização',
        description: 'Implemente serialize/deserialize que preserve a forma da árvore.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'Classificador de Imagens com CNN',
    description: 'Treine uma rede convolucional para classificar imagens do CIFAR-10 e avalie sua precisão.',
    build_desc: 'Você usará PyTorch para construir, treinar e avaliar uma CNN no dataset CIFAR-10 (10 classes). Inclui pipeline de data augmentation, treinamento com validação, e matriz de confusão.',
    icon: '🖼️', difficulty: 'advanced', language: 'python', category: 'ai-ml',
    time_est: '12-15 horas', prereqs: 'Python avançado, álgebra linear, fundamentos de redes neurais',
    tags: ['python', 'pytorch', 'cnn', 'deep-learning', 'computer-vision'],
    concepts: ['Convoluções e pooling', 'Backpropagation', 'Data augmentation', 'Overfitting e regularização', 'Métricas de classificação'],
    steps: [
      { title: 'Setup do ambiente e dataset',
        description: 'Crie um virtualenv e instale torch, torchvision, matplotlib. Carregue o CIFAR-10 com transformações (normalização + augmentation: random crop, flip).' },
      { title: 'Arquitetura da CNN',
        description: 'Defina uma CNN com 3 blocos conv (Conv→BatchNorm→ReLU→MaxPool) seguidos por 2 camadas densas. Saída de 10 logits.' },
      { title: 'Loop de treinamento',
        description: 'Implemente training loop com optimizer Adam (lr=1e-3), cross-entropy loss, e log de loss/accuracy por época para treino e validação.' },
      { title: 'Avaliação e matriz de confusão',
        description: 'No final, calcule accuracy no test set e gere uma matriz de confusão (sklearn ou manual com matplotlib).' },
      { title: 'Salvamento e inferência',
        description: 'Salve o modelo treinado com torch.save. Crie um script que aceita uma imagem qualquer (resize → normalize) e prediz a classe.' },
    ],
    code: [
      { filename: 'model.py', language: 'python', code:
`import torch.nn as nn

class CNN(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(3, 32, 3, padding=1), nn.BatchNorm2d(32), nn.ReLU(), nn.MaxPool2d(2),
            nn.Conv2d(32, 64, 3, padding=1), nn.BatchNorm2d(64), nn.ReLU(), nn.MaxPool2d(2),
            nn.Conv2d(64, 128, 3, padding=1), nn.BatchNorm2d(128), nn.ReLU(), nn.MaxPool2d(2),
        )
        self.classifier = nn.Sequential(
            nn.Flatten(),
            nn.Linear(128 * 4 * 4, 256), nn.ReLU(), nn.Dropout(0.4),
            nn.Linear(256, num_classes),
        )
    def forward(self, x):
        return self.classifier(self.features(x))` },
    ],
    challenges: [
      { title: 'Transfer learning',
        description: 'Substitua a CNN pelo ResNet18 pré-treinado com fine-tuning. Compare a precisão.' },
      { title: 'Web demo',
        description: 'Crie uma API Flask/FastAPI que recebe uma imagem e retorna a classe + probabilidades.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'Chatbot Baseado em Regras com NLP',
    description: 'Chatbot que responde perguntas frequentes usando classificação de intenção via TF-IDF.',
    build_desc: 'Construa um chatbot conversacional para FAQ que classifica a intenção do usuário em uma de N categorias usando TF-IDF + similaridade de cossenos. Inclui CLI interativa e dados em JSON.',
    icon: '💬', difficulty: 'intermediate', language: 'python', category: 'ai-ml',
    time_est: '6-8 horas', prereqs: 'Python intermediário, noções de NLP',
    tags: ['python', 'nlp', 'tf-idf', 'chatbot', 'sklearn'],
    concepts: ['Tokenização e pré-processamento', 'TF-IDF', 'Similaridade de cossenos', 'Classificação multi-classe'],
    steps: [
      { title: 'Dataset de intenções',
        description: 'Crie um JSON com 8-10 intenções (saudação, despedida, horário, preço, etc.), cada uma com 5+ exemplos de pergunta e uma lista de respostas.' },
      { title: 'Pré-processamento',
        description: 'Normalize texto: lowercase, remoção de pontuação, stopwords (use nltk ou implemente manualmente para PT-BR).' },
      { title: 'Vetorização com TF-IDF',
        description: 'Use sklearn.feature_extraction.text.TfidfVectorizer para treinar nos exemplos. Salve o vetorizador.' },
      { title: 'Predição por similaridade',
        description: 'Para cada input do usuário, vetorize e calcule similaridade de cossenos com cada intenção. Escolha a maior, com threshold de 0.3 (senão "não entendi").' },
      { title: 'CLI interativa e logging',
        description: 'Loop que lê input do usuário, mostra resposta e a confiança. Salve toda conversa em chat_log.csv.' },
    ],
    code: [
      { filename: 'chatbot.py', language: 'python', code:
`from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import json, random

with open('intents.json') as f:
    intents = json.load(f)

texts, labels = [], []
for intent in intents:
    for example in intent['examples']:
        texts.append(example); labels.append(intent['tag'])

vec = TfidfVectorizer().fit(texts)
X = vec.transform(texts)

def reply(query, threshold=0.3):
    sims = cosine_similarity(vec.transform([query]), X)[0]
    idx = sims.argmax()
    if sims[idx] < threshold:
        return 'Desculpe, não entendi.'
    tag = labels[idx]
    options = next(i for i in intents if i['tag'] == tag)['responses']
    return random.choice(options)` },
    ],
    challenges: [
      { title: 'Modelo neural',
        description: 'Substitua TF-IDF por embeddings com sentence-transformers e compare a precisão.' },
      { title: 'Web UI',
        description: 'Coloque o chatbot atrás de uma API Flask com interface web simples.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'Gerenciador de Arquivos via CLI',
    description: 'CLI em Rust para navegar, copiar, mover e procurar arquivos com saída colorida.',
    build_desc: 'Construa uma ferramenta de linha de comando em Rust que aceita subcomandos (ls, cp, mv, rm, find) com flags. Saída colorida no terminal, tratamento robusto de erros e testes de integração.',
    icon: '📁', difficulty: 'intermediate', language: 'rust', category: 'cli',
    time_est: '8-10 horas', prereqs: 'Rust básico, ownership, Result/Option',
    tags: ['rust', 'cli', 'filesystem', 'clap'],
    concepts: ['Parsing de argumentos com clap', 'Tratamento de erros idiomático', 'I/O de filesystem', 'Iteradores'],
    steps: [
      { title: 'Setup com cargo e clap',
        description: 'Crie o projeto com cargo new. Adicione clap (derive feature) e colored como dependências. Defina a struct CLI com subcomandos.' },
      { title: 'Comandos ls e find',
        description: 'Implemente "ls [path] [--all] [--long]" listando entradas. Implemente "find <pattern> [path]" que percorre recursivamente (use walkdir) e imprime caminhos coincidentes.' },
      { title: 'cp, mv e rm',
        description: 'Implemente os 3 comandos. Para rm, exija flag -r para diretórios. Use std::fs apropriadamente e propague erros com ?.' },
      { title: 'Saída colorida e progresso',
        description: 'Use a crate "colored" para mostrar diretórios em azul, executáveis em verde, e mensagens de erro em vermelho. Para operações longas, mostre uma barra com a crate "indicatif".' },
      { title: 'Testes de integração',
        description: 'Crie tests/ que invoca o binário (cargo test) em um diretório temporário (tempfile crate) e verifica os efeitos no filesystem.' },
    ],
    code: [
      { filename: 'main.rs', language: 'rust', code:
`use clap::{Parser, Subcommand};
use colored::*;
use std::path::PathBuf;

#[derive(Parser)]
#[command(name = "fm", version, about = "File manager CLI")]
struct Cli { #[command(subcommand)] cmd: Cmd }

#[derive(Subcommand)]
enum Cmd {
    Ls { path: Option<PathBuf>, #[arg(long)] all: bool },
    Find { pattern: String, path: Option<PathBuf> },
    Cp { src: PathBuf, dst: PathBuf },
    Mv { src: PathBuf, dst: PathBuf },
    Rm { path: PathBuf, #[arg(short)] recursive: bool },
}

fn main() -> anyhow::Result<()> {
    match Cli::parse().cmd {
        Cmd::Ls { path, all } => list(path.unwrap_or_else(|| ".".into()), all)?,
        // ...
        _ => {}
    }
    Ok(())
}` },
    ],
    challenges: [
      { title: 'Watch mode',
        description: 'Adicione "fm watch <path>" que monitora alterações usando a crate notify e imprime cada evento.' },
      { title: 'Compressão',
        description: 'Adicione comandos compress/extract para .tar.gz usando a crate flate2.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'Sistema de Login com JWT (TypeScript)',
    description: 'Backend Node.js + TypeScript com registro, login, refresh tokens e middleware de autorização.',
    build_desc: 'Construa uma API de autenticação completa em TypeScript: registro com hash de senha (bcrypt), emissão de access + refresh tokens, rota protegida de exemplo, rotação segura de tokens e logout com revogação.',
    icon: '🔐', difficulty: 'advanced', language: 'typescript', category: 'web',
    time_est: '10-12 horas', prereqs: 'TypeScript, Node.js, fundamentos de HTTP e JWT',
    tags: ['typescript', 'node', 'jwt', 'security', 'express'],
    concepts: ['Hashing de senha com bcrypt', 'Access vs refresh tokens', 'Middleware Express', 'Validação de schema', 'Tipos discriminantes'],
    steps: [
      { title: 'Setup TS + Express',
        description: 'Inicialize projeto com tsc init. Instale express, jsonwebtoken, bcryptjs, zod e suas typings. Configure scripts dev e build.' },
      { title: 'Registro com validação',
        description: 'POST /auth/register: valida body com zod (email, password >=8). Hash com bcrypt (rounds=12). Salva em "users" (use SQLite ou Postgres). Retorna 201.' },
      { title: 'Login e emissão de tokens',
        description: 'POST /auth/login: compara senha hash. Emite accessToken (15min) e refreshToken (7d). Persiste hash do refresh em "refresh_tokens".' },
      { title: 'Middleware requireAuth e rota protegida',
        description: 'Implemente middleware que valida o Bearer accessToken e injeta req.user. Crie GET /me protegida.' },
      { title: 'Refresh e logout',
        description: 'POST /auth/refresh: aceita refreshToken válido, revoga o antigo (rotação) e emite novo par. POST /auth/logout: revoga o refresh atual.' },
    ],
    code: [
      { filename: 'auth.ts', language: 'typescript', code:
`import jwt from 'jsonwebtoken';

const ACCESS_TTL = '15m';
const REFRESH_TTL = '7d';

export type TokenPayload = { sub: number; role: 'user' | 'admin' };

export function issueTokens(payload: TokenPayload) {
  const accessToken  = jwt.sign(payload, process.env.JWT_SECRET!,         { expiresIn: ACCESS_TTL });
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET!, { expiresIn: REFRESH_TTL });
  return { accessToken, refreshToken };
}` },
    ],
    challenges: [
      { title: '2FA por TOTP',
        description: 'Integre TOTP (compatível com Google Authenticator) usando a lib speakeasy ou otplib.' },
      { title: 'Rate limit em /login',
        description: 'Adicione rate limiting com express-rate-limit para evitar brute force.' },
    ],
  },

  // ─────────────────────────────────────────────────────
  {
    title: 'Conversor de Moedas CLI',
    description: 'Ferramenta de linha de comando que converte valores entre moedas consumindo uma API pública.',
    build_desc: 'Construa um CLI em Python que aceita "valor moeda_origem moeda_destino", consulta uma API de cotações (com cache local de 1h) e imprime o valor convertido. Suporta lista de moedas e histórico.',
    icon: '💱', difficulty: 'beginner', language: 'python', category: 'cli',
    time_est: '4-5 horas', prereqs: 'Python básico, requests e JSON',
    tags: ['python', 'cli', 'http', 'cache'],
    concepts: ['Argparse', 'Consumo de API REST', 'Cache em disco', 'Tratamento de erros de rede'],
    steps: [
      { title: 'Argparse e validação',
        description: 'Use argparse com argumentos posicionais "amount", "from_currency", "to_currency". Valide que amount é número e moedas são 3 letras.' },
      { title: 'Cliente da API',
        description: 'Consulte a API exchangerate.host (ou similar). Use requests com timeout=5s. Trate erros HTTP e de timeout com mensagens claras.' },
      { title: 'Cache em disco',
        description: 'Salve a resposta em ~/.currency_cache.json com timestamp. Se a entrada existe e tem menos de 1h, use a versão em cache.' },
      { title: 'Subcomandos extras',
        description: 'Adicione "list" (lista moedas suportadas) e "history" (mostra as últimas N conversões feitas pelo usuário, salvas em ~/.currency_history.json).' },
    ],
    code: [
      { filename: 'convert.py', language: 'python', code:
`import argparse, json, time, os, requests

CACHE = os.path.expanduser('~/.currency_cache.json')
TTL = 3600

def get_rate(src, dst):
    cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    key = f'{src}_{dst}'
    if key in cache and time.time() - cache[key]['ts'] < TTL:
        return cache[key]['rate']
    r = requests.get(f'https://api.exchangerate.host/convert?from={src}&to={dst}', timeout=5)
    r.raise_for_status()
    rate = r.json()['result']
    cache[key] = {'rate': rate, 'ts': time.time()}
    json.dump(cache, open(CACHE, 'w'))
    return rate

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('amount', type=float)
    p.add_argument('src'); p.add_argument('dst')
    args = p.parse_args()
    rate = get_rate(args.src.upper(), args.dst.upper())
    print(f'{args.amount} {args.src.upper()} = {args.amount * rate:.2f} {args.dst.upper()}')` },
    ],
    challenges: [
      { title: 'Modo interativo',
        description: 'Adicione um REPL ("currency interactive") que mantém a sessão aberta para múltiplas conversões.' },
      { title: 'Gráfico histórico',
        description: 'Adicione "currency chart USD BRL --days 30" que baixa série temporal e plota com matplotlib.' },
    ],
  },
];

// ─────────────────────────────────────────────────────────

async function seedOne(client, p) {
  const exists = await client.query('SELECT id FROM projects WHERE title = $1', [p.title]);
  if (exists.rows.length) return { id: exists.rows[0].id, status: 'skipped' };

  const projRes = await client.query(
    `INSERT INTO projects
       (title, description, build_desc, icon, difficulty, language, category,
        time_est, prereqs, is_featured, author_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL)
     RETURNING id`,
    [p.title, p.description, p.build_desc || null, p.icon || '📁',
     p.difficulty, p.language, p.category,
     p.time_est || null, p.prereqs || null, !!p.is_featured]
  );
  const id = projRes.rows[0].id;

  if (p.tags?.length) {
    await client.query(
      `INSERT INTO project_tags (project_id, tag) SELECT $1, UNNEST($2::text[])`,
      [id, p.tags]
    );
  }
  if (p.concepts?.length) {
    await client.query(
      `INSERT INTO project_concepts (project_id, concept) SELECT $1, UNNEST($2::text[])`,
      [id, p.concepts]
    );
  }
  for (let i = 0; i < (p.steps || []).length; i++) {
    const s = p.steps[i];
    await client.query(
      'INSERT INTO project_steps (project_id, step_order, title, description) VALUES ($1,$2,$3,$4)',
      [id, i + 1, s.title, s.description]
    );
  }
  for (let i = 0; i < (p.code || []).length; i++) {
    const c = p.code[i];
    await client.query(
      'INSERT INTO project_code_snippets (project_id, filename, language, code, order_idx) VALUES ($1,$2,$3,$4,$5)',
      [id, c.filename, c.language, c.code, i]
    );
  }
  for (const ch of (p.challenges || [])) {
    await client.query(
      'INSERT INTO project_challenges (project_id, title, description) VALUES ($1,$2,$3)',
      [id, ch.title, ch.description]
    );
  }
  return { id, status: 'created' };
}

async function main() {
  console.log(`Seeding ${PROJECTS.length} projects (no author yet)...\n`);
  let created = 0, skipped = 0;
  for (const p of PROJECTS) {
    const client = await getClient();
    try {
      await client.query('BEGIN');
      const r = await seedOne(client, p);
      await client.query('COMMIT');
      if (r.status === 'created') created++; else skipped++;
      console.log(`  [${r.status.padEnd(7)}] #${String(r.id).padStart(3)}  ${p.icon} ${p.title}  (${p.category}/${p.language}/${p.difficulty})`);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`  [FAILED]  ${p.title}: ${err.message}`);
    } finally {
      client.release();
    }
  }
  console.log(`\nDone: ${created} created, ${skipped} already existed.`);
}

main()
  .catch(err => { console.error('Seed failed:', err); process.exit(1); })
  .finally(() => pool.end());
