import {
	CHUNK_SIZE,
	WorldEdits,
	editedTileAt,
	getLand,
	isWater,
	landOfSeed,
	tileAtWorld,
	type ChunkRef,
	type Direction,
	type GridPos,
	type ItemId,
	type Outfit,
	type TrainerLook as LandLook,
	chunkOf
} from '@mathgame/engine';
import * as THREE from 'three';
import { motion } from '../motion';
import { Butterflies } from './ambient';
import { animateIdle, animateWalk, buildPlayerMesh } from './animals';
import { BOAT_STAND, buildBoatMesh, poseBoat, standAstern } from './boat';
import { SUN_FROM, WORLD_LIGHT } from './campfire';
import { Chaser } from './chaser';
import { ChunkRing } from './chunks';
import { ClearingEffects, SWING_SECONDS, SWING_STRIKE, animateSwing, buildTool } from './clearing';
import { FishingEffect, type CastOutcome } from './fishing';
import { Skis } from './skis';
import { BODY_LEAN, airborne, legHeight, legLean, legSpin, type Leg } from './rides';
import { BOARD_STAND, BUGGY_SEAT, Buggy, Jet, Sandboard } from './vehicles';
import { SLED_STAND, Sled } from './sled';
import { Greetings } from './doctor';
import { appearScale, smoothstep } from './ease';
import { buildGliderMesh, poseGlider } from './glider';
import { buildPlaneMesh, disposePlane, doorOf, posePlane, type PlanePose } from './plane';
import { WatchedFights } from './fights';
import { release } from './merge';
import { OtherPlayers } from './others';
import { airEffect } from './power-looks';
import { SetAura, effectSamples } from './set-effects';
import { Mirage } from './mirage';
import { outfitKey } from './skins';
import { COLORS, GLIDER_COLORS, PLAYER_LOOK } from './palette';
import { SIT_DROP, poseRider } from './mount';
import { Poofs } from './poof';
import { PortraitStudio } from './portraits';
import {
	WATER_TOP,
	buildTileProps,
	disposeChunkGroup,
	glowLava,
	groundTop,
	type WorldTiles
} from './tiles';
import { Tumbleweed } from './tumbleweed';
import {
	FACING_ANGLE,
	slidesBetween,
	strideOnto,
	trainerPose,
	trainerStep,
	worldOf,
	type WorldAt,
	BOG_DEPTH,
	QUICK_DEPTH,
	settle
} from './trainer';

/**
 * The trainer with the glider, as explore poses them this frame: how far up
 * into the air (`lift`, 0 on the ground to 1 cruising), how open the canopy
 * is (`open`, 0 folded on the back to 1 overhead), how deep the wind-up's
 * crouch is before a take-off (`crouch`, 0 to 1), and a hop in place when a
 * take-off was refused (`hop`, 0 to 1 through it).
 */
export interface AirPose {
	lift: number;
	open: number;
	crouch: number;
	hop: number;
}

const GROUNDED: AirPose = { lift: 0, open: 0, crouch: 0, hop: 0 };

/**
 * The trainer on a mount's back (`Follower.seat`): how high over the ground
 * its back is, and how far they sit there (0 to 1, as it grows in or shrinks away).
 */
export interface Seat {
	height: number;
	weight: number;
}

const ON_FOOT: Seat = { height: 0, weight: 0 };

/** Seconds the glider takes to grow onto the trainer's back when it is bought. */
const GLIDER_ARRIVES_SECONDS = 0.45;

/**
 * A scene drawn instead of the world, with its own camera: the battle scene,
 * or the title's starter stage.
 */
export interface Stage {
	readonly scene: THREE.Scene;
	readonly camera: THREE.Camera;
	/** Advance its animation; `t` is seconds. */
	update(t: number): void;
	/** Match the canvas, in CSS pixels. */
	resize(width: number, height: number): void;
}

/** How many tiles tall the viewport is (the title's scenery measures the screen with it too). */
export const VIEW_HEIGHT_TILES = 14;
const CAMERA_PITCH = THREE.MathUtils.degToRad(50);
/** The camera's turn about the vertical, from +z towards +x (the title's scenery uses it too). */
export const CAMERA_YAW = THREE.MathUtils.degToRad(35);
/** Where the camera rides relative to what it looks at: pitch and yaw never change. */
const CAMERA_OFFSET = new THREE.Vector3(
	Math.sin(CAMERA_YAW) * Math.cos(CAMERA_PITCH),
	Math.sin(CAMERA_PITCH),
	Math.cos(CAMERA_YAW) * Math.cos(CAMERA_PITCH)
).multiplyScalar(40);

/** Seconds the boat takes to grow onto the trainer's back when it is bought. */
const BOAT_ARRIVES_SECONDS = 0.45;

/** Where the sun hangs from what the camera looks at: its light comes from the same way everywhere. */
const SUN_OFFSET = new THREE.Vector3(...SUN_FROM);

/** Whether two overlays clear the same tiles: their text forms are canonical. */
function sameEdits(a: WorldEdits, b: WorldEdits): boolean {
	if (a === b) return true;
	const [x, y] = [a.encode(), b.encode()];
	return a.sameChests(b) && x.length === y.length && x.every((entry, i) => entry === y[i]);
}

/**
 * How many device pixels the game draws per CSS pixel on a canvas `width` ×
 * `height` CSS pixels big, on a screen of `device` pixels per CSS pixel. The
 * GPU's time goes with the pixels it fills, so the drawing holds at most
 * `PIXEL_BUDGET` pixels (a big phone held sideways at 2×), except that a
 * screen bigger than a phone keeps 1.5 per CSS pixel, where the figures'
 * edges stay crisp; never more than 2, nor than the screen has. At an older
 * iPad's 1080×810 that is 1.5: 56% of the pixels of 2×, the frame 40% quicker
 * on a laptop GPU of its class (#150).
 */
export function pixelRatioFor(width: number, height: number, device: number): number {
	const budget = Math.sqrt(PIXEL_BUDGET / Math.max(1, width * height));
	return Math.min(device, MAX_PIXEL_RATIO, Math.max(BIG_SCREEN_PIXEL_RATIO, budget));
}
const PIXEL_BUDGET = 1_800_000;
const MAX_PIXEL_RATIO = 2;
const BIG_SCREEN_PIXEL_RATIO = 1.5;

/** Fit the world's camera to a canvas `aspect` wide: always 14 tiles tall, as wide as the window. */
export function frameWorldCamera(camera: THREE.OrthographicCamera, aspect: number): void {
	const halfH = VIEW_HEIGHT_TILES / 2;
	camera.left = -halfH * aspect;
	camera.right = halfH * aspect;
	camera.top = halfH;
	camera.bottom = -halfH;
	camera.updateProjectionMatrix();
}

/** Point the world's camera at `target` (on the ground) from its one fixed angle. */
export function aimWorldCamera(camera: THREE.OrthographicCamera, target: THREE.Vector3): void {
	camera.position.copy(target).add(CAMERA_OFFSET);
	camera.lookAt(target);
	camera.updateMatrixWorld();
}

/** The plane between lands as `setPlane` puts it on screen. */
export interface PlaneOnScreen {
	/** Where it parks, in grid units: x, and the grid's y (the world's z). */
	at: { x: number; y: number };
	heading: Direction;
	/** On the water, as a seaplane on floats (`PlaneSpot.water`). */
	water?: boolean;
	pose: PlanePose;
	/** How far the trainer is from their tile into it: 0 on their tile, 1 inside. */
	ride: number;
}

/** The top of ground at height 0, which a mirage floats over. */
const GROUND_TOP = 0.5;

/**
 * Owns the Three.js scene: a fixed-angle orthographic camera (no zoom, no
 * rotation — the world reads like a diorama), flat-shaded low-poly meshes,
 * one directional light with shadows and a sky-and-ground fill. The chunks
 * around the player are built as the player approaches them and freed when they fall behind
 * (`chunks.ts`), each as the player left it (a tree they chopped is a
 * stump). Figures (the player and anything added with `addFigure`)
 * breathe a little every frame, and the player swings its arms and legs
 * through each step (smaller with reduced motion), and its tool when it
 * clears a tile (`clearing.ts`).
 *
 * Once the player owns the boat (`setBoat`) the trainer carries it upside
 * down on their back (`boat.ts`); a step onto the water swings it under
 * them as they hop in, a step back onto land swings it back, and out on the
 * water they stand in it, gliding from tile to tile, the two of them rocking
 * gently on the water (still with reduced motion, where the boat snaps from
 * the back to the water half way through the step instead).
 */
export class GameRenderer {
	private renderer: THREE.WebGLRenderer;
	private scene = new THREE.Scene();
	private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
	private player: THREE.Group;
	/** The skins the trainer wears (`setOutfit`). */
	private outfit: Outfit = {};
	/** How the land on screen dresses the trainer (`LandSpec.look`). */
	private wears: LandLook = 'bare';
	/** The effect of a whole skin set on the trainer (`set-effects.ts`), and whether they are on their way. */
	private aura: SetAura;
	private going = false;
	/** Something is over the world (the menu, a card): a set's opening burst waits for it to go. */
	covered = false;
	private figures: THREE.Group[] = [];
	private chunks = new ChunkRing(this.scene);
	private seed = 0;
	/** The tiles the player has cleared, as the chunks on screen show them. */
	private edits = WorldEdits.none;
	/** Trees tipping over and rocks cracking, until each is gone. */
	private clearings = new ClearingEffects(this.scene);
	/** A line cast into a fishing hole, while it plays. */
	private fishing = new FishingEffect(this.scene);
	/** The trainer's swing in progress: the tool in its hand and when it started (seconds). */
	private swing: { tool: THREE.Group; start: number } | null = null;
	private cameraTarget = new THREE.Vector3();
	/** The player's step as last placed: how far through it (1 is standing) and which foot leads. */
	private step = { progress: 1, stride: 1 as 1 | -1 };
	/** While set, this scene is drawn instead of the world. */
	private stage: Stage | null = null;
	/** A few butterflies round the middle of the screen (`ambient.ts`), kept out of view but for there. */
	private butterflies = new Butterflies(this.scene, this.camera);
	/** What rolls through the Desert instead. */
	private tumbleweed = new Tumbleweed(this.scene, this.camera);
	/** When the world was last drawn, in seconds, for the butterflies' time step. */
	private lastT = -1;
	/** The boat on the trainer, built the first time the player owns one; hidden while they don't. */
	private boat: THREE.Group | null = null;
	private boatOwned = false;
	/** The skis on the trainer's feet, when owned: on the ground only. */
	private skis = new Skis();
	private skisOwned = false;
	/** The Desert's board under the trainer, and the buggy round them while they drive (`setDriving`). */
	private board = new Sandboard();
	private buggy = new Buggy();
	private driving = false;
	/** The tile of a slide, a jump or a throw under way (`setLeg`), and how far over it they are. */
	private leg: Leg | null = null;
	private boardOwned = false;
	/** How the trainer goes this frame, as `setPlayer` worked it out. */
	private ride = { drives: false, board: false, air: false };
	/** How far the buggy has settled in quicksand (`settle`), and the step that says whether it does. */
	private bog = 0;
	private stand: { from: GridPos; to: GridPos; progress: number } | null = null;
	/** The jet of the geyser that throws the trainer. */
	private jet = new Jet();
	/** The dog sled under the trainer while their lead pulls it (the follower's `pulling`). */
	private sled = new Sled();
	private pull: { reach: number; height: number } | null = null;
	/**
	 * The step under way on skis: gliding (no stride, no hop, an even pace),
	 * how fast (0 to 1, for the spray), and over water: skimming it on skis
	 * (`over`), or the boat swinging in under them where a skim ends (`board`).
	 */
	private ski: { glide: boolean; speed: number; skim: 'over' | 'board' | null } = {
		glide: false,
		speed: 0,
		skim: null
	};
	/** How far the boat is under the trainer this frame: 0 on their back, 1 afloat under them. */
	private afloat = 0;
	/** Seconds since the boat was bought, while it grows onto the trainer's back. */
	private boatArriving: number | null = null;
	/** Where `setPlayer` last put the trainer, before the water rocks them. */
	private playerAt = new THREE.Vector3();
	/** The glider on the trainer, built the first time the player owns one. */
	private glider: THREE.Group | null = null;
	/** The plane between lands while it is on screen (`setPlane`), and where it stands. */
	private plane: THREE.Group | null = null;
	private planeShow: PlaneOnScreen | null = null;
	private gliderOwned = false;
	/** Seconds since the glider was bought, while it grows onto the trainer's back. */
	private gliderArriving: number | null = null;
	/** The trainer's pose with the glider, as `setPlayer` last had it. */
	private air: AirPose = GROUNDED;
	/** How far the trainer sits on a mount this frame: 0 on foot (and up in the air). */
	private sitting = 0;
	/** The dark disc on the ground under a trainer in the air: where they are over. */
	private shadow: THREE.Mesh;
	/**
	 * The landing ring: a soft cream ring on the tile the glider would come
	 * down on if the kid let go now, and over a tree or a rock, the tool that
	 * will clear it. Hidden on the ground.
	 */
	private ring: THREE.Mesh;
	private ringTools: Partial<Record<ItemId, THREE.Group>> = {};
	private ringAt: GridPos | null = null;
	private ringTool: ItemId | null = null;
	/** Little clouds of dust where a trainer turns up out of nowhere. */
	private poofs = new Poofs(this.scene);
	/** Which druids are greeting the trainer, who came near them. */
	private greetings = new Greetings();
	/** The mirage nearest the trainer, in the Desert (`mirage.ts`). */
	readonly mirage = new Mirage();
	/** Quicksand under the trainer, as `setTug` last had it. */
	private tug = { free: 0, sway: 0 };
	/** Draws the animal book's pictures, made the first time the book asks for one. */
	private studio: PortraitStudio | null = null;
	/** The other players in view, each with their lead (`others.ts`). */
	readonly others: OtherPlayers = new OtherPlayers(this.scene, this, this.poofs, (at) =>
		this.burst(at)
	);
	/** Their battles, drawn beside them (`fights.ts`). */
	readonly fights: WatchedFights = new WatchedFights(this.scene, this, this.poofs, this.others);
	/** A wild bird following the glider down (`chaser.ts`), which explore flies. */
	readonly chaser: Chaser = new Chaser(this, this.scene, () => this.camera);

	constructor(private canvas: HTMLCanvasElement) {
		this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = THREE.PCFShadowMap;
		this.renderer.outputColorSpace = THREE.SRGBColorSpace;

		this.scene.background = new THREE.Color(COLORS.sky);
		this.scene.fog = new THREE.Fog(COLORS.sky, 40, 70);

		this.scene.add(this.camera);
		this.scene.add(this.mirage.mesh);

		// The world's only lights, always the same two: a campfire's glow is painted (`campfire.ts`).
		const hemi = new THREE.HemisphereLight(WORLD_LIGHT.sky, WORLD_LIGHT.bounce, WORLD_LIGHT.fill);
		this.scene.add(hemi);
		const sun = new THREE.DirectionalLight(WORLD_LIGHT.sun, WORLD_LIGHT.sunIntensity);
		sun.position.set(...SUN_FROM);
		sun.castShadow = true;
		sun.shadow.mapSize.set(2048, 2048);
		sun.shadow.camera.left = -24;
		sun.shadow.camera.right = 24;
		sun.shadow.camera.top = 24;
		sun.shadow.camera.bottom = -24;
		sun.shadow.camera.near = 1;
		sun.shadow.camera.far = 60;
		sun.shadow.bias = -0.0005;
		this.scene.add(sun);
		this.scene.add(sun.target);
		this.sun = sun;

		this.player = buildPlayerMesh();
		this.scene.add(this.player);
		this.aura = new SetAura(this.player);
		this.scene.add(effectSamples());
		this.player.add(this.skis.group);
		this.player.add(this.sled.group);
		this.player.add(this.board.group);
		this.player.add(this.buggy.group);
		this.scene.add(this.jet.group);
		// Turned the way they face first, then leant forward or back along it (a slide, a jump).
		this.player.rotation.order = 'YXZ';

		// Built once, for as long as the page lives, and shown only while the trainer flies.
		const shadow = new THREE.CircleGeometry(0.3, 16);
		shadow.rotateX(-Math.PI / 2);
		this.shadow = new THREE.Mesh(
			shadow,
			new THREE.MeshBasicMaterial({
				color: GLIDER_COLORS.shadow,
				transparent: true,
				opacity: 0,
				depthWrite: false
			})
		);
		this.shadow.visible = false;
		this.scene.add(this.shadow);
		const ring = new THREE.RingGeometry(0.3, 0.42, 28);
		ring.rotateX(-Math.PI / 2);
		// Drawn over everything, a tree's crown included: it marks a tile, it is no thing on it.
		this.ring = new THREE.Mesh(
			ring,
			new THREE.MeshBasicMaterial({
				color: GLIDER_COLORS.ring,
				transparent: true,
				opacity: 0.9,
				depthTest: false,
				depthWrite: false
			})
		);
		this.ring.renderOrder = 10;
		this.ring.visible = false;
		this.scene.add(this.ring);

		window.addEventListener('resize', () => this.resize());
		this.resize();
		this.warmUp();
	}
	private sun: THREE.DirectionalLight;

	/**
	 * Compile what a tent draws with (its cloth, the doctor, his fire, the
	 * glow) and the lava of the Desert, and what the scene holds hidden till it is needed (the flier's
	 * shadow and the landing ring), as the page starts, in the background
	 * where the browser can, rather than on the frame the first tent or
	 * lava comes into view or the first glide takes off, which the compile would stall
	 * (#151). The world's lights never change, so these programs serve for
	 * good.
	 */
	private warmUp(): void {
		for (const tile of [
			{ kind: 'tent', biome: 'meadow', height: 0 },
			{ kind: 'lava', biome: 'lava-field', height: 0 }
		] as const) {
			const props = buildTileProps(tile, 0, 0);
			this.renderer
				.compileAsync(props, this.camera, this.scene)
				.catch(() => undefined)
				.finally(() => disposeChunkGroup(props));
		}
		// Hidden things are passed over by a compile of the scene: the mirage by itself.
		this.renderer.compileAsync(this.mirage.mesh, this.camera, this.scene).catch(() => undefined);
		this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
	}

	/**
	 * Draw world `seed`, as `edits` leave it. The chunks already built stay
	 * when it is the world on screen with the same edits; with other edits
	 * (a new game after the title showed a saved one) they are built again.
	 */
	setWorld(seed: number, edits: WorldEdits = WorldEdits.none): void {
		if (seed === this.seed && this.chunks.size > 0) {
			if (sameEdits(edits, this.edits)) return;
			this.edits = edits;
			this.chunks.reset(seed, edits);
			this.mirage.setWorld(seed, edits);
			return;
		}
		this.seed = seed;
		this.edits = edits;
		this.dress(getLand(landOfSeed(seed)).look);
		this.chunks.reset(seed, edits);
		this.clearings.clear();
		this.fishing.stop();
		this.poofs.clear();
		this.greetings.clear();
		this.others.setWorld(seed);
		this.fights.setWorld(seed);
		this.butterflies.setWorld(seed);
		this.mirage.setWorld(seed, edits);
		this.tumbleweed.setWorld(seed);
	}

	/**
	 * The trainer in the skins the kid wears ([[PRODUCT]] §4 "Skins"): a hat
	 * in the cap's place, a shirt in the shirt's, and whatever the face and
	 * the back wear. Only the figure changes, as `dress` does. `fresh`: just
	 * put on, so a whole set's effect opens with a burst.
	 */
	setOutfit(outfit: Outfit, fresh = false): void {
		this.outfit = outfit;
		this.aura.wear(outfit, fresh);
		this.dress(this.wears);
	}

	/**
	 * The trainer in the land's look (`wears`: in The Arctic the warm hat,
	 * in Nordland the cap), and in the skins worn (`setOutfit`). Only the figure
	 * changes: what it carries (the boat, the glider) stays on it.
	 */
	private dress(wears: LandLook): void {
		this.wears = wears;
		const rig = this.player.children[0];
		const key = `${wears}:${outfitKey(this.outfit)}`;
		if (!rig || this.player.userData.dressed === key) return;
		this.endSwing();
		const dressed = buildPlayerMesh({ ...PLAYER_LOOK, wears, outfit: this.outfit }).children[0];
		if (!dressed) return;
		this.player.remove(rig);
		// The old figure's shape is shared: let it go, so it is freed once no one wears it.
		release(rig);
		this.player.add(dressed);
		// The rig is the figure's first child: the walk, the breath and the rider's pose read it there.
		this.player.children.splice(this.player.children.indexOf(dressed), 1);
		this.player.children.unshift(dressed);
		this.player.userData.dressed = key;
		this.player.userData.airborne = undefined;
	}

	/** A poof round the player's feet, on `pos`: they just turned up there (Go to). */
	poofAt(pos: GridPos): void {
		const { y } = trainerStep(this.world(), pos, pos, 1, this.boatOwned, motion.reduced);
		this.poofs.play(new THREE.Vector3(pos.x, y, pos.y), motion.reduced);
	}

	/**
	 * Where a point in the world is on the canvas, in CSS pixels from the top
	 * left, as this frame's camera sees it (`visible`: inside the canvas).
	 */
	toScreen(p: THREE.Vector3): { x: number; y: number; visible: boolean } {
		const v = p.clone().project(this.camera);
		const { w, h } = this.size();
		const x = ((v.x + 1) / 2) * w;
		const y = ((1 - v.y) / 2) * h;
		return { x, y, visible: x >= 0 && x <= w && y >= 0 && y <= h };
	}

	/** Where the ground at grid `(x, y)` is on the canvas: for pointing at something off screen. */
	groundToScreen(x: number, y: number): { x: number; y: number } {
		return this.toScreen(new THREE.Vector3(x, 0, y));
	}

	/** The canvas size in CSS pixels, for what is drawn over it. */
	screenSize(): { w: number; h: number } {
		return this.size();
	}

	/** Whether the world is on screen: no battle or starter stage drawn instead. */
	get showingWorld(): boolean {
		return this.stage === null;
	}

	/**
	 * The player cleared the tile at `pos` (and the far chunks in `regrown`
	 * grew back): from now on the world is as `edits` leave it. The chunk
	 * holding it is built again with the stump or the gravel, and the chop
	 * plays: the trainer swings `tool`, and what stood there (the seed's own
	 * tile) tips over or cracks, away from the way the trainer faces.
	 */
	cleared(
		pos: GridPos,
		tool: ItemId,
		facing: Direction,
		edits: WorldEdits,
		regrown: readonly ChunkRef[]
	): void {
		this.edits = edits;
		const chunk = { cx: Math.floor(pos.x / CHUNK_SIZE), cy: Math.floor(pos.y / CHUNK_SIZE) };
		this.chunks.setEdits(edits, [chunk, ...regrown]);
		this.mirage.setWorld(this.seed, edits);
		const now = performance.now() / 1000;
		this.clearings.play(tileAtWorld(this.seed, pos.x, pos.y), pos, facing, now);
		this.startSwing(tool, now);
	}

	/**
	 * Others cleared tiles in `chunks`: the world is as `edits` leave it. The chunks are built again a few a frame,
	 * since a whole area can come at once.
	 */
	othersCleared(edits: WorldEdits, chunks: readonly ChunkRef[]): void {
		this.edits = edits;
		this.chunks.setEdits(edits, chunks, true);
		this.mirage.setWorld(this.seed, edits);
	}

	/** The treasure chests on `changed` went (or one came back): the world is as `edits` leave it. */
	chestsChanged(edits: WorldEdits, changed: readonly GridPos[]): void {
		this.edits = edits;
		this.chunks.setEdits(edits, changed.map(chunkOf));
		for (const pos of changed) {
			if (this.chunks.holds(pos) && !edits.hasChest(this.seed, pos.x, pos.y)) this.poofAt(pos);
		}
	}

	/** What the seed put at `pos` comes down now, by someone else's hand: no swing of this trainer's. */
	fall(pos: GridPos): void {
		if (!this.chunks.holds(pos)) return;
		const now = performance.now() / 1000;
		this.clearings.play(tileAtWorld(this.seed, pos.x, pos.y), pos, 'down', now - SWING_STRIKE);
	}

	/**
	 * The trainer casts a line into the fishing hole at `hole` (they stand
	 * beside it, facing it): the bobber goes under with a splash when
	 * something bit, or the line is reeled back in.
	 */
	fish(hole: GridPos, outcome: CastOutcome): void {
		this.endSwing();
		const arm = this.player.children[0]?.getObjectByName('armR');
		if (arm) this.fishing.play(arm, hole, outcome, performance.now() / 1000);
	}

	/** Whether a cast is still playing: a battle with what bit waits for the bobber to go under. */
	get castPlaying(): boolean {
		return this.fishing.playing(performance.now() / 1000);
	}

	/** The world's tiles as the player left them, for what rolls over them. */
	private tiles: WorldTiles = (x, y) => editedTileAt(this.seed, this.edits, x, y);

	/** The world as the player left it, which their own trainer walks in (a broken floating block is water). */
	private world(): WorldAt {
		return worldOf(this.seed, this.edits);
	}

	/** Put the tool in the trainer's right hand and swing it; a swing already going is replaced. */
	private startSwing(tool: ItemId, now: number): void {
		this.endSwing();
		const held = buildTool(tool);
		this.player.children[0]?.getObjectByName('armR')?.add(held);
		this.swing = { tool: held, start: now };
	}

	private endSwing(): void {
		this.swing?.tool.removeFromParent();
		this.swing = null;
	}

	ensureChunksAround(pos: GridPos): void {
		this.chunks.update(pos);
	}

	/**
	 * The player owns the boat or not: it rides on the trainer's back, or under
	 * them out on the water. Bought while the game is on (`arriving`), it grows
	 * onto their back with a little bounce.
	 */
	setBoat(owned: boolean, arriving = false): void {
		if (owned && !this.boat) {
			this.boat = buildBoatMesh();
			this.player.add(this.boat);
		}
		if (owned && !this.boatOwned && arriving) this.boatArriving = 0;
		this.boatOwned = owned;
		if (this.boat) this.boat.visible = owned;
	}

	/** The skis are the kid's (or no longer): on their feet whenever they stand on the ground. */
	setSkis(owned: boolean): void {
		this.skisOwned = owned;
	}

	/**
	 * The quicksand under the trainer has let go `free` of the way, 0 (as deep as it holds) to 1:
	 * they stand that much higher in it, and `sway` of a tug under way (-1 to 1) leans them.
	 */
	setTug(free: number, sway: number): void {
		this.tug = { free, sway };
	}

	/** The lead pulls the trainer's sled (its harness `reach` ahead, `height` up), or not (null). */
	setSled(pull: { reach: number; height: number } | null): void {
		this.pull = pull;
	}

	/** How the next steps go on skis (the explore controller's, each tile). */
	setSkiing(glide: boolean, speed: number, skim: 'over' | 'board' | null): void {
		this.ski = { glide, speed, skim };
	}

	/** The sandboard is the kid's (or no longer): under their feet as they slide down a dune. */
	setBoard(owned: boolean): void {
		this.boardOwned = owned;
	}

	/** The trainer drives the dune buggy, or is out of it. */
	setDriving(on: boolean): void {
		this.driving = on;
	}

	/** The next tile is one of a slide, a jump or a throw, or (null) a step like any other. */
	setLeg(leg: Leg | null): void {
		this.leg = leg;
	}

	/** A geyser throws the trainer: its water goes up at `at`. */
	burst(at: GridPos): void {
		this.jet.burst(at.x, groundTop(tileAtWorld(this.seed, at.x, at.y)), at.y);
	}

	/**
	 * The player owns the glider or not: folded on their back, it opens over
	 * them in the air. Bought while the game is on (`arriving`), it grows
	 * onto their back with a little bounce.
	 */
	setGlider(owned: boolean, arriving = false): void {
		if (owned && !this.glider) {
			this.glider = buildGliderMesh();
			this.player.add(this.glider);
		}
		if (owned && !this.gliderOwned && arriving) this.gliderArriving = 0;
		this.gliderOwned = owned;
		if (this.glider) this.glider.visible = owned;
	}

	/**
	 * Position the player between two tiles (progress 0..1) and face `dir`;
	 * with the glider, `air` says how far up they are and how open it is; on
	 * a mount's back, `seat` where they sit (they rise off it as they take off).
	 */
	setPlayer(
		from: GridPos,
		to: GridPos,
		progress: number,
		dir: Direction,
		air: AirPose = GROUNDED,
		seat: Seat = ON_FOOT
	): void {
		this.air = air;
		const lift = smoothstep(air.lift);
		// In the buggy they sit too, in its seat; up in the air with the glider it is left behind.
		const leg = lift === 0 ? this.leg : null;
		const drives = this.driving && lift === 0 && seat.weight === 0 && leg?.way !== 'throw';
		this.sitting = drives ? 1 : seat.weight * (1 - lift);
		const skim = this.ski.skim;
		const pose = trainerPose(
			this.world(),
			from,
			to,
			progress,
			// Skimming on skis, the boat stays on their back.
			this.boatOwned && skim === null,
			motion.reduced,
			lift,
			this.sitting,
			// On the sled's runners they glide too: an even pace, no hop.
			this.ski.glide || this.pull !== null || drives || leg !== null
		);
		const { x, z } = pose;
		let { y, afloat } = pose;
		// Tugging free of quicksand: higher in it with every tug.
		this.stand = drives ? { from, to, progress } : null;
		if (drives) y -= BOG_DEPTH * this.bog * (1 - this.tug.free);
		else y += QUICK_DEPTH * this.tug.free * (1 - lift);
		if (skim === 'board') {
			// The skim's last tile: the boat swings in under them as they glide onto it.
			afloat = motion.reduced ? (progress < 0.5 ? 0 : 1) : progress;
			y += BOAT_STAND * afloat;
		}
		this.afloat = afloat;
		// Down a dune, over its crest or thrown: where that puts them, over no ground a step knows.
		if (leg) y = legHeight(this.world(), leg, progress, motion.reduced);
		const boards = leg !== null && !drives && (leg.way === 'slide' || leg.way === 'board');
		this.ride = {
			drives,
			board: boards && this.boardOwned,
			air: airborne(leg)
		};
		if (this.ride.board) y += BOARD_STAND;
		// On the sled's runners, a little over the ground.
		if (this.pull && afloat === 0 && lift === 0) y += SLED_STAND;
		// A take-off refused: a little hop in place.
		const hop =
			air.hop > 0 ? Math.sin(Math.min(1, air.hop) * Math.PI) * (motion.reduced ? 0.04 : 0.14) : 0;
		// Astride: the hips on the mount's back, the feet hanging below it.
		const astride = drives ? BUGGY_SEAT : (seat.height - SIT_DROP * seat.weight) * (1 - lift);
		this.playerAt.set(x, y + hop + astride, z);
		this.player.position.copy(this.playerAt);
		// Figures face +z at rest, which is grid "down" (toward the camera).
		this.player.rotation.y = FACING_ANGLE[dir] + (leg ? legSpin(leg, progress, motion.reduced) : 0);
		// On their feet a trainer stands nearly straight, and the board tips with the slope.
		const lean = leg ? legLean(this.world(), leg, progress, motion.reduced) : 0;
		const body = drives ? 1 : BODY_LEAN;
		this.player.rotation.x = lean * body;
		this.board.group.rotation.x = lean * (1 - body);
		this.cameraTarget.set(x, 0, z);
		// Every step lands on the other foot: x + y changes by one each step. Up in the air
		// nobody walks, and on the ice nobody does either: they slide, feet together.
		const moving =
			(from.x !== to.x || from.y !== to.y) &&
			lift === 0 &&
			!this.ski.glide &&
			!this.pull &&
			!drives &&
			leg === null &&
			!slidesBetween(this.world(), from, to);
		this.step.progress = moving ? progress : 1;
		this.going = (from.x !== to.x || from.y !== to.y) && progress < 1;
		this.step.stride = strideOnto(to);
		// Off the ground, the disc under them says where they are over.
		this.placeShadow(x, z, this.ride.air ? 0.6 : lift);
	}

	/**
	 * Where the glider would come down if the kid let go now: the landing
	 * ring on that tile, with the tool that will clear it over a tree or a
	 * rock; null takes it away.
	 */
	setLandingSpot(at: GridPos | null, tool: ItemId | null = null): void {
		this.ringAt = at && { ...at };
		this.ringTool = at ? tool : null;
	}

	/** The disc on the ground under the trainer, darker the higher they are; none on the ground. */
	private placeShadow(x: number, z: number, lift: number): void {
		this.shadow.visible = lift > 0.02;
		if (!this.shadow.visible) return;
		const under = tileAtWorld(this.seed, Math.round(x), Math.round(z));
		this.shadow.position.set(x, groundTop(under) + 0.02, z);
		this.shadow.scale.setScalar(0.8 + 0.4 * lift);
		(this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.28 * lift;
	}

	/**
	 * The plane between lands ([[UI_SPEC]] § Explore mode, "The plane"),
	 * or null when there is none: parked on `at` (grid x and y, the world's
	 * x and z), its nose `heading`, as `pose` has it on its way; and the
	 * trainer `ride` of the way from their tile into it (0 on their tile, 1
	 * inside, not seen), hopping to its door.
	 */
	setPlane(show: PlaneOnScreen | null): void {
		const floats = !!show?.water;
		if (this.plane && show && floats !== !!this.planeShow?.water) {
			// Another spot, on the water where the last was on the land or the other way: the other plane.
			this.plane.removeFromParent();
			disposePlane(this.plane);
			this.plane = null;
		}
		this.planeShow = show;
		if (show && !this.plane) {
			this.plane = buildPlaneMesh(floats);
			this.scene.add(this.plane);
		} else if (!show && this.plane) {
			this.plane.removeFromParent();
			disposePlane(this.plane);
			this.plane = null;
		}
	}

	/** The plane this frame, and the trainer on their way into it or out of it. */
	private posePlaneShow(t: number): void {
		const show = this.planeShow;
		const plane = this.plane;
		this.player.scale.setScalar(1);
		if (!show || !plane) {
			this.player.visible = true;
			return;
		}
		// A seaplane sits on the water, under the land the trainer stands on.
		const spot = new THREE.Vector3(show.at.x, show.water ? WATER_TOP : this.playerAt.y, show.at.y);
		posePlane(plane, spot, show.heading, show.pose, t, motion.reduced);
		const ride = Math.min(1, Math.max(0, show.ride));
		this.player.visible = ride < 1;
		if (ride <= 0) return;
		// A hop from where they stand up onto the plane's sill, a little smaller as they go in.
		const door = doorOf(spot, this.playerAt);
		const e = smoothstep(ride);
		this.player.position.lerpVectors(this.playerAt, door, e);
		if (!motion.reduced) this.player.position.y += Math.sin(Math.PI * ride) * 0.45;
		this.player.scale.setScalar(1 - 0.35 * e);
	}

	/**
	 * Where the trainer is in the world, as `setPlayer` last put them (up in
	 * the air with the glider, their point in the air): what the birds up
	 * there fly by.
	 */
	trainerPoint(): THREE.Vector3 {
		return this.playerAt.clone();
	}

	/** The world's fixed camera, for turning a mark over a figure to face it. */
	get worldCamera(): THREE.Camera {
		return this.camera;
	}

	/**
	 * Where the player's middle is on the canvas, in CSS pixels from the top
	 * left: the encounter transition closes on it. Their body, which stands
	 * back towards the stern in the boat, not the middle of their tile.
	 */
	playerScreenPoint(): { x: number; y: number } {
		this.placeCamera();
		this.player.updateMatrixWorld(true);
		const body = this.player.children[0] ?? this.player;
		const p = body.getWorldPosition(new THREE.Vector3());
		p.y += 0.35;
		p.project(this.camera);
		const { w, h } = this.size();
		return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h };
	}

	/**
	 * Point the camera at a ground position other than the player's (the
	 * title's slow drift). The angle is the explore camera's, never another;
	 * the next `setPlayer` points it back at the player.
	 */
	lookAt(x: number, z: number): void {
		this.cameraTarget.set(x, 0, z);
	}

	/** Add a standing figure (from `animals.ts`) to the world; it idles with the player. */
	addFigure(figure: THREE.Group): void {
		this.figures.push(figure);
		this.scene.add(figure);
	}

	/** Take a figure added with `addFigure` out of the world. */
	removeFigure(figure: THREE.Group): void {
		this.figures = this.figures.filter((f) => f !== figure);
		this.scene.remove(figure);
	}

	/** Show a battle scene instead of the world, or `null` to return to it. */
	setBattle(scene: Stage | null): void {
		this.setStage(scene);
	}

	/**
	 * A picture of `speciesId`'s figure for the animal book, drawn offscreen
	 * with this renderer (`portraits.ts`): a PNG data URL, or null while the
	 * WebGL context is lost. The screen is not touched; the next frame draws
	 * as ever.
	 */
	portrait(speciesId: string): string | null {
		this.studio ??= new PortraitStudio(this.renderer);
		return this.studio.draw(speciesId);
	}

	/** A picture of skin `skinId` on the trainer (`PortraitStudio.drawSkin`), as `portrait` is an animal's. */
	skinPortrait(skinId: string): string | null {
		this.studio ??= new PortraitStudio(this.renderer);
		return this.studio.drawSkin(skinId);
	}

	/** A picture of the trainer in `outfit` (`PortraitStudio.drawOutfit`), as `skinPortrait` is of one skin. */
	outfitPortrait(outfit: Outfit): string | null {
		this.studio ??= new PortraitStudio(this.renderer);
		return this.studio.drawOutfit(outfit);
	}

	/**
	 * Draw `stage` instead of the world (a battle, the starter stage), or
	 * `null` for the world. The first time a stage is shown, everything in its
	 * scene is compiled, what it keeps hidden until later too (the battle's
	 * dust): a program compiled mid-battle stalls that frame (#159).
	 */
	setStage(stage: Stage | null): void {
		this.stage = stage;
		const { w, h } = this.size();
		stage?.resize(w, h);
		if (stage && !this.compiled.has(stage)) {
			this.compiled.add(stage);
			this.renderer.compileAsync(stage.scene, stage.camera).catch(() => undefined);
		}
	}
	/** The stages whose scenes were compiled when first shown. */
	private compiled = new WeakSet<Stage>();

	render(): void {
		const t = performance.now() / 1000;
		if (this.stage) {
			this.stage.update(t);
			this.renderer.render(this.stage.scene, this.stage.camera);
			return;
		}
		// The ring's edge, off screen, a piece a frame: its chunks, and their campfires' glow.
		this.chunks.work();
		animateIdle(this.player, t);
		// Standing in the boat, or carried, the trainer's legs don't walk; carried, they sit astride.
		animateWalk(
			this.player,
			this.step.progress,
			this.step.stride,
			this.afloat === 1 ? 0 : 1 - this.sitting
		);
		const rig = this.player.children[0];
		if (rig) poseRider(rig, this.sitting);
		this.poseBoat(t);
		this.poseFlight(t);
		if (this.swing) {
			const progress = (t - this.swing.start) / SWING_SECONDS;
			animateSwing(this.player, progress, motion.reduced);
			if (progress >= 1) this.endSwing();
		}
		this.clearings.update(t, motion.reduced);
		this.fishing.update(t, motion.reduced);
		glowLava(t, motion.reduced);
		this.posePlaneShow(t);
		// On their feet on the ground only: not in the boat, up in the air or on a mount.
		const onFeet = this.afloat === 0 && this.air.lift === 0 && this.sitting === 0;
		const sledding = this.pull !== null && onFeet;
		this.sled.update(sledding, this.pull?.reach ?? 0, this.pull?.height ?? 0);
		// On the sled, the skis are off: the sled replaces them.
		this.skis.update(
			this.skisOwned && onFeet && !sledding,
			this.ski.glide ? this.ski.speed : 0,
			t,
			motion.reduced
		);
		const ride = this.ride;
		this.board.update(ride.board, t, motion.reduced);
		this.buggy.group.position.y = -BUGGY_SEAT;
		const speed = this.ski.glide ? this.ski.speed : 0;
		this.buggy.update(ride.drives, speed, this.going, ride.air, t, motion.reduced);
		this.jet.update(t, motion.reduced);
		const dt = this.lastT < 0 ? 0 : Math.min(0.1, Math.max(0, t - this.lastT));
		const stand = this.stand;
		this.bog = stand ? settle(this.bog, dt, this.world(), stand.from, stand.to, stand.progress) : 0;
		this.aura.show(
			this.air.lift > 0 ? airEffect({ outfit: this.outfit, items: ['glider'] }) : null
		);
		this.aura.update(t, dt, this.going, 1, motion.reduced, this.covered);
		// The others walk and fade (their followers are figures too, idled below), and their
		// battles play beside them.
		const centre = { x: Math.round(this.cameraTarget.x), y: Math.round(this.cameraTarget.z) };
		this.others.setCentre(centre);
		this.others.update(t, dt);
		this.fights.setCentre(centre);
		this.fights.update(t, dt);
		this.poofs.update(t);
		this.mirage.update(this.playerAt.x, this.playerAt.z, GROUND_TOP, t, dt, motion.reduced);
		for (const f of this.figures) animateIdle(f, t, this.camera);
		this.animateDoctors(t);
		this.lastT = t;
		// Aimed first: the butterflies keep out of this frame's view, not the last one's.
		this.placeCamera();
		this.butterflies.update({ x: this.cameraTarget.x, z: this.cameraTarget.z }, dt, t);
		this.tumbleweed.update({ x: this.cameraTarget.x, z: this.cameraTarget.z }, dt, this.tiles);
		this.sun.position.copy(this.cameraTarget).add(SUN_OFFSET);
		this.sun.target.position.copy(this.cameraTarget);
		this.renderer.render(this.scene, this.camera);
	}

	/**
	 * The druids at the tents in the chunks built (`doctor.ts`): each
	 * breathes, sways and taps his staff, and one the trainer comes near hops
	 * and waves, turned their way.
	 */
	private animateDoctors(t: number): void {
		const trainer = this.playerAt;
		this.chunks.forEachDoctor((doctor) => {
			const greeting = this.greetings.check(doctor.x, doctor.z, trainer, t);
			doctor.animate(t, greeting, greeting === null ? null : trainer, motion.reduced);
		});
		this.greetings.sweep(t);
	}

	/** The camera rides a fixed offset from the target: pitch and yaw never change. */
	private placeCamera(): void {
		aimWorldCamera(this.camera, this.cameraTarget);
	}

	/**
	 * The boat where this frame's step puts it, rocking with the trainer once
	 * afloat (not with reduced motion), and growing onto their back when just
	 * bought. Afloat it stays over the middle of the tile and the trainer
	 * stands back towards its stern (their rig moves; the boat, a child of the
	 * figure, does not), leaving the bow for a rider.
	 */
	private poseBoat(t: number): void {
		const boat = this.boat;
		const rig = this.player.children[0];
		if (!boat || !this.boatOwned) {
			if (rig) rig.position.z = 0;
			return;
		}
		const calm = motion.reduced;
		const rocking = this.afloat === 1 && !calm;
		this.player.position.copy(this.playerAt);
		if (rocking) this.player.position.y += Math.sin(t * 2.1) * 0.012;
		poseBoat(boat, this.afloat, calm, rocking ? Math.sin(t * 1.6) * 0.035 : 0);
		if (rig) rig.position.z = -standAstern(this.afloat, calm);
		if (this.boatArriving !== null) {
			const dt = this.lastT < 0 ? 0 : Math.min(0.1, Math.max(0, t - this.lastT));
			this.boatArriving += dt;
			const p = this.boatArriving / BOAT_ARRIVES_SECONDS;
			boat.scale.multiplyScalar(appearScale(p, calm));
			if (p >= 1) this.boatArriving = null;
		}
	}

	/**
	 * The trainer with the glider this frame: the canopy folded on the back or
	 * open overhead (above the boat's shell when the boat rides on their back),
	 * a crouch as Space winds up a take-off, and up in the air a gentle bob
	 * and sway, the arms out a little to the lines (still with reduced
	 * motion). A glider just bought grows onto the back. Then the landing ring.
	 */
	private poseFlight(t: number): void {
		const rig = this.player.children[0];
		const calm = motion.reduced;
		const air = this.air;
		const lift = smoothstep(air.lift);
		if (rig && air.crouch > 0) {
			// Knees bent for the jump: shorter, about the feet.
			rig.scale.y *= 1 - 0.2 * air.crouch;
		}
		// Up in the air the dark disc under them is their shadow: the sun's, cast off to one side
		// and a little way off, would be a second one.
		const up = lift > 0.02;
		if (this.player.userData.airborne !== up) {
			this.player.userData.airborne = up;
			this.player.traverse((o) => {
				if (o instanceof THREE.Mesh) o.castShadow = !up;
			});
		}
		const flying = lift > 0 && !calm;
		this.player.rotation.z = flying ? Math.sin(t * 1.3) * 0.05 * lift : this.tug.sway;
		// Up in the air the boat rides on the back, so nothing else moves the trainer up or down.
		if (flying) this.player.position.y = this.playerAt.y + Math.sin(t * 2.2) * 0.03 * lift;
		for (const [name, side] of [
			['armL', -1],
			['armR', 1]
		] as const) {
			const arm = rig?.getObjectByName(name);
			if (arm) arm.rotation.z = side * 0.35 * lift;
		}
		const glider = this.glider;
		if (glider && this.gliderOwned) {
			poseGlider(glider, air.open, calm, this.boatOwned && this.afloat < 0.5);
			if (this.gliderArriving !== null) {
				const dt = this.lastT < 0 ? 0 : Math.min(0.1, Math.max(0, t - this.lastT));
				this.gliderArriving += dt;
				const p = this.gliderArriving / GLIDER_ARRIVES_SECONDS;
				glider.scale.setScalar(appearScale(p, calm));
				if (p >= 1) {
					this.gliderArriving = null;
					glider.scale.setScalar(1);
				}
			}
		}
		this.poseRing(t, calm);
	}

	/** The landing ring where `setLandingSpot` put it, breathing gently; the tool over it slowly turning. */
	private poseRing(t: number, calm: boolean): void {
		const at = this.ringAt;
		this.ring.visible = at !== null;
		for (const [id, tool] of Object.entries(this.ringTools)) {
			if (tool) tool.visible = at !== null && id === this.ringTool;
		}
		if (!at) return;
		const top = groundTop(tileAtWorld(this.seed, at.x, at.y));
		this.ring.position.set(at.x, top + 0.03, at.y);
		this.ring.scale.setScalar(calm ? 1 : 1 + Math.sin(t * 4) * 0.06);
		const id = this.ringTool;
		if (!id) return;
		let marker = this.ringTools[id];
		if (!marker) {
			// The tool of the trainer's swing, head up, its middle on the marker's origin.
			const tool = buildTool(id);
			tool.rotation.z = Math.PI;
			tool.position.y = -0.34;
			marker = new THREE.Group();
			marker.add(tool);
			marker.scale.setScalar(1.8);
			this.ringTools[id] = marker;
			this.scene.add(marker);
		}
		marker.visible = true;
		// Over the crown of a tree, or the top of a snowy rock.
		marker.position.set(at.x, top + 1.9 + (calm ? 0 : Math.sin(t * 2.5) * 0.06), at.y);
		marker.rotation.set(0, calm ? 0.6 : t * 1.5, 0);
	}

	/** The canvas's width over its height: how many tiles wide the world view is, per tile tall. */
	aspect(): number {
		const { w, h } = this.size();
		return w / Math.max(1, h);
	}

	/** The canvas size in CSS pixels. */
	private size(): { w: number; h: number } {
		return {
			w: this.canvas.clientWidth || window.innerWidth,
			h: this.canvas.clientHeight || window.innerHeight
		};
	}

	private resize(): void {
		const { w, h } = this.size();
		this.renderer.setDrawingBufferSize(w, h, pixelRatioFor(w, h, window.devicePixelRatio));
		frameWorldCamera(this.camera, w / h);
		this.stage?.resize(w, h);
	}
}
