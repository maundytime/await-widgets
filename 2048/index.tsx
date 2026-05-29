import {
	Button,
	Color,
	HStack,
	Rectangle,
	Spacer,
	Text,
	VStack,
	ZStack,
} from 'await';

type WidgetFamily = 'small' | 'medium' | 'large';
type Direction = 'up' | 'left' | 'down' | 'right';
type Tile = {
	id: Encodable;
	value: number;
	x: number;
	y: number;
};
type RenderTile = Tile & {
	scale: number;
	opacity: number;
	zIndex: number;
};
type BoardMetrics = {
	boardSide: number;
	gap: number;
	innerSide: number;
	cellSide: number;
};
type LayoutMetrics = {
	family: WidgetFamily;
	outer: number;
	panelGap: number;
	statGap: number;
	headerHeight: number;
	headerWidth: number;
	panelWidth: number;
	titleSize: number;
	statusSize: number;
	statWidth: number;
	statHeight: number;
	resetWidth: number;
	resetHeight: number;
} & BoardMetrics;
type ShapeColors = {
	fill: Color;
	foreground: Color;
};
type EntryData = {
	renderTiles: RenderTile[];
	score: number;
	best: number;
	moves: number;
	won: boolean;
	gameOver: boolean;
	openCells: number;
};
type GameState = {
	tiles: Tile[];
	renderTiles: RenderTile[];
	nextTileId: Encodable;
	score: number;
	best: number;
	moves: number;
	won: boolean;
	gameOver: boolean;
};
type StoredGameState = GameState;

const duration = 0.15;
const GRID_SIZE = 4;
const STORE_STATE_KEY = 'g';
const TILE_Z_INDEX = 2;
const NEW_TILE_Z_INDEX = 3;
const GHOST_TILE_Z_INDEX = 1;
const FADE_TILE_Z_INDEX = 0;
const BOARD_LAYER_Z_INDEX = 0;
const INFO_LAYER_Z_INDEX = 10;
const BOARD_EDGE_PADDING = 10;
const GRID_GAP_RATIO = 0.025;
const ROOT_FILL = 'F2E7D8';
const BOARD_FILL = 'B9A797';
const EMPTY_FILL = 'D8CCBE';
const STAT_FILL = 'A49282';
const ACTION_FILL = '88715D';
const ACTION_FOREGROUND = 'FFF7EA';
const TEXT_PRIMARY = '62564B';
const TEXT_MUTED = '8C8074';

function makeTileId(): Encodable {
	return Math.random().toString();
}

function widget(entry: WidgetEntry<EntryData>) {
	const layout = getLayoutMetrics(entry.size);
	return (
		<ZStack
			maxSides
			buttonStyle='borderless'
			background={ROOT_FILL}
		>
			{layout.family === 'medium'
				? (
					<HStack
						alignment='center'
						spacing={layout.panelGap}
						padding={layout.outer}
						maxSides
					>
						<BoardView tiles={entry.renderTiles} layout={layout} />
						<SidePanel state={entry} layout={layout} />
					</HStack>
				)
				: (
					<VStack spacing={layout.panelGap} padding={layout.outer} maxSides>
						{layout.family === 'large'
							? (
								<HeaderBar state={entry} layout={layout} />
							)
							: undefined}
						<BoardView tiles={entry.renderTiles} layout={layout} />
					</VStack>
				)}
		</ZStack>
	);
}

function getLayoutMetrics(size: Size): LayoutMetrics {
	const family = widgetFamily(size);
	const minSide = Math.min(size.width, size.height);

	if (family === 'medium') {
		const outer = BOARD_EDGE_PADDING;
		const panelGap = Math.max(10, Math.round(size.height * 0.07));
		const board = getBoardMetrics(size.height - outer * 2);
		const panelWidth = size.width - outer * 2 - board.boardSide - panelGap;
		const statGap = Math.max(5, Math.round(panelWidth * 0.04));
		const statWidth = Math.floor((panelWidth - statGap) / 2);

		return {
			...board,
			family,
			outer,
			panelGap,
			statGap,
			headerHeight: 0,
			headerWidth: 0,
			panelWidth,
			titleSize: Math.min(34, Math.max(24, Math.round(panelWidth * 0.18))),
			statusSize: Math.min(12, Math.max(10, Math.round(panelWidth * 0.06))),
			statWidth,
			statHeight: Math.max(30, Math.round(board.boardSide * 0.23)),
			resetWidth: panelWidth,
			resetHeight: Math.max(30, Math.round(board.boardSide * 0.2)),
		};
	}

	const outer = BOARD_EDGE_PADDING;
	const panelGap = family === 'small'
		? Math.max(6, Math.round(minSide * 0.035))
		: Math.max(8, Math.round(minSide * 0.025));
	const headerHeight = family === 'large'
		? Math.max(40, Math.round(minSide * 0.11))
		: 0;
	const maxBoardSide = family === 'large'
		? Math.min(
			size.width - outer * 2,
			size.height - outer * 2 - headerHeight - panelGap,
		)
		: minSide - outer * 2;
	const board = getBoardMetrics(maxBoardSide);

	return {
		...board,
		family,
		outer,
		panelGap,
		statGap: Math.max(6, Math.round(board.boardSide * 0.025)),
		headerHeight,
		headerWidth: board.boardSide,
		panelWidth: board.boardSide,
		titleSize: Math.min(32, Math.max(24, Math.round(board.boardSide * 0.1))),
		statusSize: Math.min(12, Math.max(10, Math.round(board.boardSide * 0.04))),
		statWidth: Math.max(48, Math.round(board.boardSide * 0.18)),
		statHeight: Math.min(
			headerHeight,
			Math.max(34, Math.round(headerHeight * 0.9)),
		),
		resetWidth: Math.max(56, Math.round(board.boardSide * 0.2)),
		resetHeight: Math.min(
			headerHeight,
			Math.max(34, Math.round(headerHeight * 0.9)),
		),
	};
}

function widgetFamily(size: Size): WidgetFamily {
	if (size.width / size.height > 1.35) {
		return 'medium';
	}

	return Math.min(size.width, size.height) < 220 ? 'small' : 'large';
}

function getBoardMetrics(maxSide: number) {
	const boardSide = Math.floor(maxSide);
	const gap = Math.max(4, Math.floor(boardSide * GRID_GAP_RATIO));
	const rawCellSide = Math.floor((boardSide - gap * (GRID_SIZE + 1)) / GRID_SIZE);
	const cellSide = rawCellSide - (rawCellSide + gap) % 2;
	const innerSide = cellSide * GRID_SIZE + gap * (GRID_SIZE - 1);
	return {
		boardSide,
		gap,
		innerSide,
		cellSide,
	};
}

function HeaderBar({
	state,
	layout,
}: {
	state: EntryData;
	layout: LayoutMetrics;
}) {
	return (
		<HStack
			frame={{width: layout.headerWidth, height: layout.headerHeight}}
			spacing={layout.statGap}
			zIndex={INFO_LAYER_Z_INDEX}
			contentTransition='numericText'
		>
			<VStack alignment='leading' spacing={0}>
				<Text
					value='2048'
					fontSize={layout.titleSize}
					fontDesign='monospaced'
					fontWeight={900}
					foreground={TEXT_PRIMARY}
					lineLimit={1}
					minimumScaleFactor={0.1}
				/>
				<Text
					value={headerStatus(state)}
					fontSize={layout.statusSize}
					fontDesign='monospaced'
					fontWeight={700}
					foreground={TEXT_MUTED}
					lineLimit={1}
					minimumScaleFactor={0.1}
				/>
			</VStack>
			<Spacer />
			<StatCard
				label='SCORE'
				value={state.score}
				width={layout.statWidth}
				height={layout.statHeight}
			/>
			<StatCard
				label='BEST'
				value={state.best}
				width={layout.statWidth}
				height={layout.statHeight}
			/>
			<CompactButton
				label='NEW'
				intent={app.reset()}
				width={layout.resetWidth}
				height={layout.resetHeight}
			/>
		</HStack>
	);
}

function SidePanel({
	state,
	layout,
}: {
	state: EntryData;
	layout: LayoutMetrics;
}) {
	return (
		<VStack
			alignment='leading'
			frame={{width: layout.panelWidth, height: layout.boardSide}}
			spacing={layout.panelGap}
			zIndex={INFO_LAYER_Z_INDEX}
			contentTransition='numericText'
		>
			<VStack alignment='leading' spacing={2}>
				<Text
					value='2048'
					fontSize={layout.titleSize}
					fontDesign='monospaced'
					fontWeight={900}
					foreground={TEXT_PRIMARY}
					lineLimit={1}
					minimumScaleFactor={0.1}
				/>
				<Text
					value={headerStatus(state)}
					fontSize={layout.statusSize}
					fontDesign='monospaced'
					fontWeight={700}
					foreground={TEXT_MUTED}
					lineLimit={1}
					minimumScaleFactor={0.1}
				/>
			</VStack>
			<HStack spacing={layout.statGap}>
				<StatCard
					label='SCORE'
					value={state.score}
					width={layout.statWidth}
					height={layout.statHeight}
				/>
				<StatCard
					label='BEST'
					value={state.best}
					width={layout.statWidth}
					height={layout.statHeight}
				/>
			</HStack>
			<Spacer />
			<CompactButton
				label='NEW'
				intent={app.reset()}
				width={layout.resetWidth}
				height={layout.resetHeight}
			/>
		</VStack>
	);
}

function BoardView({
	tiles,
	layout,
}: {
	tiles: RenderTile[];
	layout: LayoutMetrics;
}) {
	return (
		<ZStack
			frame={{width: layout.boardSide, height: layout.boardSide}}
			zIndex={BOARD_LAYER_Z_INDEX}
		>
			<Rectangle
				fill={BOARD_FILL}
				frame={{width: layout.boardSide, height: layout.boardSide}}
			/>
			<VStack
				frame={{width: layout.innerSide, height: layout.innerSide}}
				spacing={layout.gap}
			>
				{Array.from({length: GRID_SIZE}, _ => (
					<HStack spacing={layout.gap}>
						{Array.from({length: GRID_SIZE}, _ => (
							<Rectangle
								fill={EMPTY_FILL}
								frame={{width: layout.cellSide, height: layout.cellSide}}
							/>
						))}
					</HStack>
				))}
			</VStack>
			<ZStack frame={{width: layout.innerSide, height: layout.innerSide}}>
				{sortRenderTiles(tiles).map(tile => (
					<TileView
						tile={tile}
						side={layout.cellSide}
						gap={layout.gap}
						innerSide={layout.innerSide}
					/>
				))}
			</ZStack>
			<ZStack
				frame={{width: layout.boardSide, height: layout.boardSide}}
				contentShape={
					<Rectangle frame={{width: layout.boardSide, height: layout.boardSide}} />
				}
			>
				<BoardControls />
			</ZStack>
		</ZStack>
	);
}

function BoardControls() {
	return (
		<VStack geometryGroup scaleEffect={2} rotationEffect={45}>
			<HStack>
				<Button intent={app.move('up')}>
					<Color value='' />
				</Button>
				<Button intent={app.move('right')}>
					<Color value='' />
				</Button>
			</HStack>
			<HStack>
				<Button intent={app.move('left')}>
					<Color value='' />
				</Button>
				<Button intent={app.move('down')}>
					<Color value='' />
				</Button>
			</HStack>
		</VStack>
	);
}

function TileView({
	tile,
	side,
	gap,
	innerSide,
}: {
	tile: RenderTile;
	side: number;
	gap: number;
	innerSide: number;
}) {
	const step = side + gap;
	const origin = -innerSide / 2 + side / 2;
	const offset = {
		x: origin + tile.x * step,
		y: origin + tile.y * step,
	};
	const colors = tileColor(tile.value);
	return (
		<ZStack
			frame={{width: side, height: side}}
			zIndex={tile.zIndex}
			geometryGroup
			offset={offset}
			opacity={tile.opacity}
			animation={{duration, type: 'smooth', value: offset}}
			id={tile.id}
		>
			<Text
				value={tile.value}
				fontSize={tileFontSize(tile.value, side)}
				fontDesign='monospaced'
				fontWeight={900}
				foreground={colors.foreground}
				lineLimit={1}
				minimumScaleFactor={0.1}
				maxSides
				background={colors.fill}
				contentTransition='numericText'
				animation={{duration, type: 'smooth', value: tile.value}}
				geometryGroup
				scaleEffect={tile.scale}
				animation_={{
					delay: duration,
					duration,
					type: 'smooth',
					value: tile.scale,
				}}
			/>
		</ZStack>
	);
}

function StatCard({
	label,
	value,
	width,
	height,
}: {
	label: string;
	value: number;
	width: number;
	height: number;
}) {
	return (
		<ZStack frame={{width, height}}>
			<Rectangle fill={STAT_FILL} />
			<VStack spacing={1}>
				<Text
					value={label}
					fontSize={Math.min(height * 0.26, 10)}
					fontDesign='monospaced'
					fontWeight={700}
					foreground={ACTION_FOREGROUND}
					lineLimit={1}
					minimumScaleFactor={0.1}
				/>
				<Text
					value={value}
					fontSize={Math.min(height * 0.46, 20)}
					fontDesign='monospaced'
					fontWeight={900}
					foreground={ACTION_FOREGROUND}
					lineLimit={1}
					minimumScaleFactor={0.1}
					monospacedDigit
				/>
			</VStack>
		</ZStack>
	);
}

function CompactButton({
	label,
	intent,
	width,
	height,
}: {
	label: string;
	intent: IntentInfo;
	width: number;
	height: number;
}) {
	return (
		<Button intent={intent}>
			<ZStack frame={{width, height}}>
				<Rectangle fill={ACTION_FILL} />
				<Text
					value={label}
					fontSize={Math.min(height * 0.42, 18)}
					fontDesign='monospaced'
					fontWeight={800}
					foreground={ACTION_FOREGROUND}
					lineLimit={1}
					minimumScaleFactor={0.1}
				/>
			</ZStack>
		</Button>
	);
}

function widgetTimeline(_context: TimelineContext): Timeline<EntryData> {
	const state = getCurrentState();
	AwaitStore.set('s', AwaitStore.num('s') + 1);
	return {
		entries: [
			{
				date: new Date(),
				...entryFromState(state),
			},
		],
	};
}

function entryFromState(state: GameState): EntryData {
	return {
		renderTiles: state.renderTiles,
		score: state.score,
		best: state.best,
		moves: state.moves,
		won: state.won,
		gameOver: state.gameOver,
		openCells: countEmpty(state.tiles),
	};
}

function headerStatus(state: EntryData) {
	if (state.gameOver) {
		return 'STUCK';
	}

	if (state.won) {
		return `WIN ${state.openCells}`;
	}

	return `MOVE ${state.moves} · ${state.openCells} OPEN`;
}

function tileColor(value: number): ShapeColors {
	return {
		fill: tileFill(value),
		foreground: value <= 4 ? TEXT_PRIMARY : ACTION_FOREGROUND,
	};
}

function tileFill(value: number): Color {
	switch (value) {
		case 2: {
			return 'F0E6DC';
		}

		case 4: {
			return 'EBDDCA';
		}

		case 8: {
			return 'F1AE72';
		}

		case 16: {
			return 'F29260';
		}

		case 32: {
			return 'F37258';
		}

		case 64: {
			return 'EE5A38';
		}

		case 128: {
			return 'EBC86A';
		}

		case 256: {
			return 'EAC557';
		}

		case 512: {
			return 'E9BF48';
		}

		case 1024: {
			return 'E7BA39';
		}

		case 2048: {
			return 'E3B22D';
		}

		default: {
			return '3B352F';
		}
	}
}

function tileFontSize(value: number, side: number) {
	const digits = String(value).length;

	if (digits <= 2) {
		return side * 0.38;
	}

	if (digits === 3) {
		return side * 0.3;
	}

	if (digits === 4) {
		return side * 0.22;
	}

	return side * 0.18;
}

function getCurrentState(): GameState {
	const currentValue = AwaitStore.get<GameState>(STORE_STATE_KEY);
	if (currentValue) {
		return currentValue;
	}

	const init = createInitialState();
	AwaitStore.set(STORE_STATE_KEY, init);
	return init;
}

function writeState(state: GameState) {
	AwaitStore.set(STORE_STATE_KEY, normalizeState(state));
}

function reset() {
	writeState(createInitialState(getCurrentState().best));
}

function move(direction: Direction) {
	const currentState = getCurrentState();
	const nextState = applyMove(currentState, direction);

	if (nextState !== currentState) {
		writeState(nextState);
	}
}

function createInitialState(best = 0): GameState {
	let tiles: Tile[] = [];
	const nextTileId = makeTileId();

	tiles = spawnRandomTile(tiles);
	tiles = spawnRandomTile(tiles);

	return {
		tiles,
		renderTiles: buildRenderTiles(tiles, nextTileId),
		nextTileId,
		score: 0,
		best,
		moves: 0,
		won: false,
		gameOver: false,
	};
}

function applyMove(state: GameState, direction: Direction) {
	if (state.gameOver) {
		return state;
	}

	const moveResult = moveTiles(state.tiles, direction);
	if (!moveResult.moved) {
		return state;
	}

	const score = state.score + moveResult.gained;
	const best = Math.max(state.best, score);
	const nextTiles = spawnRandomTile(moveResult.tiles, state.nextTileId);
	const nextTileId = makeTileId();

	return normalizeState({
		tiles: nextTiles,
		renderTiles: buildRenderTiles(
			nextTiles,
			nextTileId,
			moveResult.ghostTiles,
			state.renderTiles,
		),
		nextTileId,
		score,
		best,
		moves: state.moves + 1,
		won: state.won,
		gameOver: false,
	});
}

function moveTiles(tiles: Tile[], direction: Direction) {
	let moved = false;
	let gained = 0;
	const nextTiles: Tile[] = [];
	const ghostTiles: Tile[] = [];

	for (let lane = 0; lane < GRID_SIZE; lane += 1) {
		const lineResult = moveLine(
			getLineTiles(tiles, direction, lane),
			direction,
			lane,
		);
		moved ||= lineResult.moved;
		gained += lineResult.gained;
		nextTiles.push(...lineResult.tiles);
		ghostTiles.push(...lineResult.ghostTiles);
	}

	return {
		moved,
		gained,
		tiles: sortTiles(nextTiles),
		ghostTiles: sortTiles(ghostTiles),
	};
}

function getLineTiles(tiles: Tile[], direction: Direction, lane: number) {
	const vertical = direction === 'up' || direction === 'down';
	const lineTiles = tiles.filter(tile =>
		vertical ? tile.x === lane : tile.y === lane);
	const towardStart = direction === 'left' || direction === 'up';

	return [...lineTiles].toSorted((left, right) => {
		const leftAxis = vertical ? left.y : left.x;
		const rightAxis = vertical ? right.y : right.x;
		return towardStart ? leftAxis - rightAxis : rightAxis - leftAxis;
	});
}

function moveLine(lineTiles: Tile[], direction: Direction, lane: number) {
	const towardStart = direction === 'left' || direction === 'up';
	let targetAxis = towardStart ? 0 : GRID_SIZE - 1;
	let moved = false;
	let gained = 0;
	const tiles: Tile[] = [];
	const ghostTiles: Tile[] = [];

	for (let index = 0; index < lineTiles.length; index += 1) {
		const current = lineTiles[index];
		const next = lineTiles[index + 1];

		if (current.value === next?.value) {
			const survivor = placeTile(current, direction, lane, targetAxis);
			const merged = {
				...survivor,
				value: current.value * 2,
			};
			const ghost = placeTile(next, direction, lane, targetAxis);

			tiles.push(merged);
			ghostTiles.push(ghost);
			gained += merged.value;
			moved
				||= tileAxis(current, direction) !== targetAxis
					|| tileAxis(next, direction) !== targetAxis;
			index += 1;
		} else {
			const tile = placeTile(current, direction, lane, targetAxis);
			tiles.push(tile);
			moved ||= tileAxis(current, direction) !== targetAxis;
		}

		targetAxis += towardStart ? 1 : -1;
	}

	return {
		moved,
		gained,
		tiles,
		ghostTiles,
	};
}

function placeTile(
	tile: Tile,
	direction: Direction,
	lane: number,
	axis: number,
): Tile {
	if (direction === 'left' || direction === 'right') {
		return {
			id: tile.id,
			value: tile.value,
			x: axis,
			y: lane,
		};
	}

	return {
		id: tile.id,
		value: tile.value,
		x: lane,
		y: axis,
	};
}

function tileAxis(tile: Tile, direction: Direction) {
	return direction === 'left' || direction === 'right' ? tile.x : tile.y;
}

function spawnRandomTile(tiles: Tile[], id = makeTileId()) {
	const occupied = new Set(tiles.map(tile => `${tile.x}:${tile.y}`));
	const emptyCells: Array<[number, number]> = [];

	for (let y = 0; y < GRID_SIZE; y += 1) {
		for (let x = 0; x < GRID_SIZE; x += 1) {
			if (!occupied.has(`${x}:${y}`)) {
				emptyCells.push([x, y]);
			}
		}
	}

	if (emptyCells.length === 0) {
		return sortTiles(tiles);
	}

	const [x, y] = emptyCells[Math.floor(Math.random() * emptyCells.length)];
	const tile: Tile = {
		id,
		value: Math.random() < 0.1 ? 4 : 2,
		x,
		y,
	};

	return sortTiles([...tiles, tile]);
}

function buildRenderTiles(
	tiles: Tile[],
	nextTileId: Encodable,
	ghostTiles: Tile[] = [],
	previousRenderTiles: RenderTile[] = [],
) {
	const previousTiles = new Map(previousRenderTiles.map(tile => [tile.id, tile]));
	const activeTileIds = new Set(tiles.map(tile => tile.id));
	const activeGhostIds = new Set(ghostTiles.map(tile => tile.id));
	const currentTiles = [...ghostTiles, ...tiles];
	const currentTilesById = new Map(currentTiles.map(tile => [tile.id, tile]));
	const previousHostsByCell = new Map(previousRenderTiles
		.filter(tile => tile.zIndex >= TILE_Z_INDEX && tile.scale === 1)
		.map(tile => [`${tile.x}:${tile.y}`, tile] as const));
	const createRenderTile = (
		tile: Tile,
		options: {
			scale: number;
			opacity: number;
			zIndex: number;
		},
	): RenderTile => ({
		...tile,
		scale: options.scale,
		opacity: options.opacity,
		zIndex: options.zIndex,
	});
	const fadingGhostTiles: RenderTile[] = previousRenderTiles
		.filter(tile =>
			tile.zIndex === GHOST_TILE_Z_INDEX
			&& tile.opacity !== 0
			&& !activeTileIds.has(tile.id)
			&& !activeGhostIds.has(tile.id))
		.map(tile => {
			const host = previousHostsByCell.get(`${tile.x}:${tile.y}`);
			const target = host ? currentTilesById.get(host.id) : undefined;
			return createRenderTile(
				{
					...tile,
					x: target?.x ?? tile.x,
					y: target?.y ?? tile.y,
				},
				{
					scale: 1,
					opacity: 0,
					zIndex: FADE_TILE_Z_INDEX,
				},
			);
		});
	const existingTiles: RenderTile[] = [
		...fadingGhostTiles,
		...ghostTiles.map(tile =>
			createRenderTile(tile, {
				scale: 1,
				opacity: 1,
				zIndex: GHOST_TILE_Z_INDEX,
			})),
		...tiles.map(tile =>
			createRenderTile(tile, {
				scale: 1,
				opacity: 1,
				zIndex:
					previousTiles.get(tile.id)?.scale === 1
						? TILE_Z_INDEX
						: NEW_TILE_Z_INDEX,
			})),
	];
	const reservedTile = createRenderTile(
		{
			id: nextTileId,
			value: 2,
			x: 0,
			y: 0,
		},
		{
			zIndex: NEW_TILE_Z_INDEX,
			scale: 0,
			opacity: 1,
		},
	);

	return sortRenderTiles([...existingTiles, reservedTile]);
}

function sortTiles(tiles: Tile[]) {
	return [...tiles].toSorted((left, right) => left.y - right.y || left.x - right.x);
}

function sortRenderTiles(tiles: RenderTile[]) {
	return [...tiles].toSorted((left, right) =>
		left.zIndex - right.zIndex || left.y - right.y || left.x - right.x);
}

function countEmpty(tiles: Tile[]) {
	return GRID_SIZE * GRID_SIZE - tiles.length;
}

function hasWinningTile(tiles: Tile[]) {
	return tiles.some(tile => tile.value >= 2048);
}

function hasMoves(tiles: Tile[]) {
	if (tiles.length < GRID_SIZE * GRID_SIZE) {
		return true;
	}

	const board = boardFromTiles(tiles);

	for (let y = 0; y < GRID_SIZE; y += 1) {
		for (let x = 0; x < GRID_SIZE; x += 1) {
			const current = board[y][x];
			if (board[y]?.[x + 1] === current || board[y + 1]?.[x] === current) {
				return true;
			}
		}
	}

	return false;
}

function boardFromTiles(tiles: Tile[]) {
	const board = Array.from({length: GRID_SIZE}, () =>
		Array.from({length: GRID_SIZE}, () => 0));

	for (const tile of tiles) {
		board[tile.y][tile.x] = tile.value;
	}

	return board;
}

function normalizeState(state: StoredGameState): GameState {
	const tiles = sortTiles(state.tiles);
	const renderTiles = sortRenderTiles(state.renderTiles);

	return {
		...state,
		tiles,
		renderTiles,
		nextTileId: state.nextTileId,
		best: Math.max(state.best, state.score),
		won: state.won || hasWinningTile(tiles),
		gameOver: !hasMoves(tiles),
	};
}

const app = Await.define({
	widget,
	widgetTimeline,
	widgetIntents: {
		move,
		reset,
	},
});
