# Olympics: padrões de artes dos Olímpicos

App web para montar as artes dos Olímpicos. Hoje ele tem o padrão **Medalha** (1080 × 1350), com e sem tarja de patrocínio.
Você escolhe a medalha, a modalidade, o nome do atleta e a foto, e baixa o PNG pronto.

Versão publicada: https://olympics-padroes.vercel.app

---

## 1. O que você precisa ter instalado

| Programa | Para quê | Onde baixar |
|---|---|---|
| **Git** | Baixar o projeto | https://git-scm.com/downloads |
| **Node.js 18 ou mais novo** | Rodar o app no computador | https://nodejs.org (versão LTS) |

Para conferir se já estão instalados, abra o terminal (no Windows, o **PowerShell**) e rode:

```bash
git --version
node --version
```

Se os dois mostrarem um número de versão, pode seguir.

---

## 2. Baixar o projeto

```bash
git clone <URL-DO-REPOSITORIO> olympics
cd olympics
```

Se o repositório for privado, o Git vai pedir login no GitHub na primeira vez. Use a conta que recebeu o convite.

---

## 3. Rodar no seu computador (jeito mais simples)

```bash
npm run local
```

Depois abra **http://localhost:5191** no navegador.
Para parar, volte ao terminal e aperte `Ctrl + C`.

> Nesse modo as **tarjas cadastradas ficam salvas só no seu navegador**.
> O resto funciona igual à versão publicada: foto, textos, medalhas, tarja pronta e download do PNG.

---

## 4. Como usar

1. **Versão:** "Sem tarja" ou "Com tarja".
2. **Medalha:** Ouro, Prata ou Bronze.
3. **Modalidade:** busque o esporte. O texto ao lado do pictograma pode ser editado.
4. **Nome do atleta** e **competição**. Nomes longos diminuem e, se precisar, quebram em duas linhas.
5. **Foto:** envie ou arraste para a prévia. Arraste a foto para enquadrar e use a roda do mouse para dar zoom.
6. **Tarja** (só na versão "Com tarja"):
   - **Patrocinador:** cadastre nome, texto (ex.: OFERECIMENTO) e logo. O fundo do logo pode ser:
     - **Branca**: caixa branca.
     - **Colorida**: o app sugere as cores tiradas do próprio logo, ou você escolhe outra no seletor.
     - **Sem caixa**: logo direto sobre a barra preta.

     A arte mostra a tarja ao vivo enquanto você cadastra.
   - **Tarja pronta:** suba um PNG já finalizado, que fica **por cima de todas as camadas**.
     Uma arte 1080 × 1350 cobre o quadro todo. Uma faixa (ex.: 1080 × 100) encaixa no rodapé.
7. **Baixar PNG.**

---

## 5. (Opcional) Publicar a sua própria cópia na Vercel

Faça isso se quiser um link na internet e **tarjas compartilhadas com o seu time**.

1. Crie uma conta grátis em https://vercel.com.
2. Instale a ferramenta da Vercel e faça login:
   ```bash
   npm install -g vercel
   vercel login
   ```
3. Dentro da pasta do projeto:
   ```bash
   npm install
   vercel link
   ```
   Responda às perguntas e crie um projeto novo.
4. No painel da Vercel, abra o projeto, vá em **Storage → Create → Blob** e conecte o Blob ao projeto.
   É ele que guarda as tarjas para todo mundo.
5. Publique:
   ```bash
   vercel --prod
   ```

Para testar localmente **com** as tarjas na nuvem depois de conectar o Blob, rode `vercel env pull` e depois `npm run dev`.

---

## 6. Estrutura do projeto

```
olympics/
├── api/tarjas.js            # API das tarjas (Vercel Blob): listar, salvar, excluir
├── public/
│   ├── index.html
│   ├── css/style.css
│   ├── assets/              # fontes, degradê, medalhas, pictogramas, logo
│   └── js/
│       ├── app.js           # menu de padrões e rotas (#/medalha)
│       ├── padroes/medalha.js   # desenho e interface do padrão Medalha
│       ├── tarjas.js        # salvar tarjas (nuvem ou navegador) e cores do logo
│       ├── combobox.js      # busca de modalidade
│       ├── modalidades.js   # lista de esportes e pictogramas
│       └── ui.js            # avisos e carregamento de imagens
├── scripts/servidor-local.cjs   # servidor do `npm run local`
├── package.json
└── vercel.json
```

**Para criar um padrão novo:** crie `public/js/padroes/<nome>.js` exportando `mount(el)` e registre em `public/js/app.js`.

---

## Problemas comuns

- **`npm` ou `node` não é reconhecido:** instale o Node.js e abra um terminal novo.
- **Porta 5191 ocupada:** rode com outra porta. No PowerShell: `$env:PORT=5200; npm run local`. No Mac/Linux: `PORT=5200 npm run local`.
- **Tarjas sumiram:** no `npm run local` elas ficam no navegador. Limpar os dados do site apaga as tarjas.
