// Comportamento do menu lateral (roda no navegador, não no servidor).

// 1) Destaca o item da página aberta.
// location.pathname é o caminho da URL atual, por exemplo "/turmaUpdate/3".
// Cada item do menu tem data-secao (ex.: "turma"); se o caminho começa com "/turma", o item fica ativo.
// Assim /turmaList, /turmaCreate e /turmaUpdate/3 marcam todos o item "Turmas".
const caminho = location.pathname;
document.querySelectorAll('.menu-item').forEach(function (item) {
    if (caminho.startsWith('/' + item.dataset.secao)) {
        item.classList.add('ativo');
    }
});

// 2) No celular, o botão ☰ abre e fecha o menu (a classe "aberto" é tratada no estilo.css).
const menu = document.getElementById('menuLateral');
const fundo = document.getElementById('menuFundo');
function alternarMenu() {
    menu.classList.toggle('aberto');
    fundo.classList.toggle('aberto');
}
document.getElementById('botaoMenu').addEventListener('click', alternarMenu);
fundo.addEventListener('click', alternarMenu);
