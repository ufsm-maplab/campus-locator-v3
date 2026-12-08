# Mapa UFSM v3

Mapa do campus sede com plantas interativas do prédio principal do Centro de Tecnologia, Prédio 07.

## Executar

Na pasta extraída:

```bash
python3 -m http.server 8000 --directory dist
```

Abra http://localhost:8000. Para publicar, use o conteúdo de `dist/` em uma hospedagem estática. O protótipo usa HTML, CSS e JavaScript, sem compilação nem chave de API. É preciso servir os arquivos por HTTP porque o navegador carrega o catálogo e as plantas separadamente.

## Explorar

- Busque **07** para localizar o Centro de Tecnologia e abra **Ver pavimentos**. Busque **Pérsio** ou **337-B** para abrir uma sala diretamente.
- Os botões **3**, **2** e **T** trocam de pavimento. Toque no contorno ou no número de uma sala para selecioná-la. Toque na faixa da planta para ampliar um trecho do prédio. O botão de enquadramento volta à vista do pavimento inteiro.
- Use **2D** para ler a planta e **3D** para inspecionar a disposição de espaços e aberturas. Alternar mantém o pavimento e a sala selecionada. Em 2D, o ícone de camadas sobrepõe o desenho original. Em 3D, o ícone de rotação alterna entre mover e girar com um dedo, e Shift+arraste também gira.
- **Ver no campus**, na ficha da sala, mostra onde fica o prédio e mantém a sala acessível por **Ver sala**. Use o ícone de compartilhar para copiar um link que abre nessa vista ou diretamente na sala. Na ficha da sala, o ícone de documento abre o PDF original.

## Vista 360°

No segundo pavimento do CT, abra a ficha da **sala 202** e escolha **360°**. Arraste com o mouse ou com o dedo, ou use as setas na tela ou no teclado. Em celulares com sensor disponível, a orientação do aparelho controla a vista. Em navegadores que solicitam permissão, toque em **Movimento** para ativar. A orientação exige HTTPS ou localhost. Os controles manuais continuam disponíveis se o sensor não responder.

O módulo e a foto são carregados ao abrir a vista. O visualizador usa o Three.js que já acompanha o mapa. A imagem é a foto fornecida da sala 202. Referências de interação: [guided-360-capture, de Ricardo Facco Pigatto](https://github.com/rpfacco/guided-360-capture/blob/main/js/viewer.js) e [360° Jardim Botânico UFSM](https://github.com/jardimbotanicoufsm/360).

## Dados e renderização

O catálogo mantém os 282 locais do pacote anterior. O CT usa os mesmos 104 ambientes em três pavimentos, com aliases, notas, contornos, portas e as plantas SVG e PDF de origem. Os contornos estão nas coordenadas locais dos desenhos. A reconstrução mostra um pavimento por vez e usa alturas ilustrativas. O ponto no campus representa o prédio. Entradas específicas, trajetos internos e posicionamento interno ainda precisam de dados próprios.

MapLibre GL JS 5.6.2 desenha o campus, com tiles raster do OpenStreetMap e uma camada local GeoJSON de edifícios. Os rótulos dos prédios são controles independentes e evitam sobreposição. Leaflet assume o mapa externo se MapLibre não conseguir inicializar. O mapa base requer conexão. Busca, dados e plantas são servidos pelo próprio pacote. A localização externa é solicitada quando o usuário toca no controle correspondente.

A planta 2D usa SVG e a vista 3D usa Three.js com câmera ortográfica. Em dispositivos sem WebGL, a planta 2D continua disponível.

## Validação

```bash
node test-search.mjs
node test-indoor.mjs
node test-navigation.mjs
```

## Busca por aliases

`dist/search-aliases.mjs` reúne sinônimos do catálogo e aliases de unidades associados aos códigos dos seus prédios. Por exemplo, **CT 334a** encontra a sala 334 pelo alias 334-A, e **CCSH** ou **Centro de Ciências Sociais e Humanas** encontram os prédios associados à unidade. A busca por sala exige que o prédio tenha dados internos no mapa. Atualmente, as plantas cobrem o prédio 07.
