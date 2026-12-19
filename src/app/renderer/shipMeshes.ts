import {
	IsometricMeshBuilder,
	type Vector3D,
} from './rasteriser'
import type { ShipArchetypeId } from './ships'

export type ThrusterPlumePalette = 'cyan' | 'orange' | 'violet' | 'gold'

export interface ThrusterNozzleAnchor {
	position: Vector3D
	plumeLength: number
	plumeRadius: number
	plumeColor?: ThrusterPlumePalette
}

export interface MuzzleGlowAnchor {
	position: Vector3D
	radius: number
}

export interface PixelShipMeshBundle {
	builder: IsometricMeshBuilder
	thrusters: ThrusterNozzleAnchor[]
	muzzles: MuzzleGlowAnchor[]
}

export function buildDistinctPixelShipMesh(
	archetype: ShipArchetypeId,
	recoilShift: number,
	includeVerticalFins: boolean,
): PixelShipMeshBundle {
	switch (archetype) {
		case 'science_helios_mk1':
			return buildExplorerEnterpriseMesh(recoilShift)
		case 'hauler_atlas_mk1':
			return buildSmugglerFreighterMesh(recoilShift)
		case 'corsair_hammerhead_mk1':
			return buildDestroyerCruiserMesh(recoilShift)
		case 'retro_rocket_mk1':
			return buildMinerHarvesterMesh(recoilShift)
		case 'striker_wraith_mk1':
			return buildStealthFighterMesh(recoilShift, includeVerticalFins)
		case 'seraph_needle_mk1':
			return buildPassengerLinerMesh(recoilShift, includeVerticalFins)
		case 'valkyrie_crescent_mk1':
			return buildSupportFrigateRingMesh()
		case 'interceptor_vanguard_mk1':
		default:
			return buildVanguardInterceptorMesh(recoilShift, includeVerticalFins)
	}
}

// 00. VANGUARD INTERCEPTOR — Classic Twin-Prong 16-Bit Arcade Fighter
function buildVanguardInterceptorMesh(
	recoilShift: number,
	includeVerticalFins: boolean,
): PixelShipMeshBundle {
	const builder = new IsometricMeshBuilder()
	const thrusters: ThrusterNozzleAnchor[] = []
	const muzzles: MuzzleGlowAnchor[] = []

	builder.addHexahedron({
		bottomBackLeft: { forward: -3.0, right: -0.9, up: -0.55 },
		bottomBackRight: { forward: -3.0, right: 0.9, up: -0.55 },
		bottomFrontRight: { forward: 2.6, right: 0.74, up: -0.45 },
		bottomFrontLeft: { forward: 2.6, right: -0.74, up: -0.45 },
		topBackLeft: { forward: -2.9, right: -0.74, up: 0.78 },
		topBackRight: { forward: -2.9, right: 0.74, up: 0.78 },
		topFrontRight: { forward: 2.45, right: 0.62, up: 0.55 },
		topFrontLeft: { forward: 2.45, right: -0.62, up: 0.55 },
		materials: {
			default: 'pinkHull',
			right: 'violetArmor',
			left: 'violetArmor',
		},
		partIdentifier: 'vanguard-core',
	})

	builder.addHexahedron({
		bottomBackLeft: { forward: 2.2, right: -0.7, up: -0.42 },
		bottomBackRight: { forward: 2.2, right: 0.7, up: -0.42 },
		bottomFrontRight: { forward: 4.5, right: 0.34, up: -0.34 },
		bottomFrontLeft: { forward: 4.5, right: -0.34, up: -0.34 },
		topBackLeft: { forward: 2.2, right: -0.6, up: 0.52 },
		topBackRight: { forward: 2.2, right: 0.6, up: 0.52 },
		topFrontRight: { forward: 4.42, right: 0.26, up: 0.04 },
		topFrontLeft: { forward: 4.42, right: -0.26, up: 0.04 },
		materials: { default: 'pinkHull', front: 'violetArmor' },
		partIdentifier: 'vanguard-nose',
	})

	builder.addHexahedron({
		bottomBackLeft: { forward: -3.0, right: -0.76, up: 0.65 },
		bottomBackRight: { forward: -3.0, right: 0.76, up: 0.65 },
		bottomFrontRight: { forward: 0.1, right: 0.7, up: 0.65 },
		bottomFrontLeft: { forward: 0.1, right: -0.7, up: 0.65 },
		topBackLeft: { forward: -2.9, right: -0.66, up: 1.22 },
		topBackRight: { forward: -2.9, right: 0.66, up: 1.22 },
		topFrontRight: { forward: -0.1, right: 0.6, up: 1.16 },
		topFrontLeft: { forward: -0.1, right: -0.6, up: 1.16 },
		materials: { default: 'violetArmor', front: 'pinkHull' },
		partIdentifier: 'vanguard-spine',
	})

	for (let slatIndex = 0; slatIndex < 3; slatIndex += 1) {
		const slatForward = -2.25 + slatIndex * 0.52
		builder.addBox({
			minForward: slatForward,
			maxForward: slatForward + 0.24,
			minRight: -0.44,
			maxRight: 0.44,
			minUp: 1.16,
			maxUp: 1.32,
			materials: 'darkRecess',
			partIdentifier: 'vanguard-vent',
			options: { isDecal: true },
		})
	}

	addArchedCanopy(builder, {
		backForward: 0.22,
		midForward: 1.9,
		frontForward: 3.18,
		halfWidth: 0.72,
		baseUp: 0.54,
		peakUp: 1.38,
	})

	for (const side of [-1, 1] as const) {
		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: 0.1, right: 0.76, up: -0.48 },
			bottomBackOuter: { forward: 0.1, right: 1.8, up: -0.48 },
			bottomFrontOuter: { forward: 5.35, right: 1.0, up: -0.26 },
			bottomFrontInner: { forward: 5.35, right: 0.6, up: -0.26 },
			topBackInner: { forward: 0.2, right: 0.72, up: 0.52 },
			topBackOuter: { forward: 0.2, right: 1.72, up: 0.42 },
			topFrontOuter: { forward: 5.22, right: 0.92, up: -0.02 },
			topFrontInner: { forward: 5.22, right: 0.65, up: 0.04 },
			materials: { default: 'pinkHull', top: 'coralEdge', right: 'violetArmor' },
			partIdentifier: `vanguard-prong-${side}`,
		})

		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: -3.05, right: 0.8, up: 0.22 },
			bottomBackOuter: { forward: -3.05, right: 1.86, up: 0.22 },
			bottomFrontOuter: { forward: 0.55, right: 1.8, up: 0.26 },
			bottomFrontInner: { forward: 0.55, right: 0.8, up: 0.26 },
			topBackInner: { forward: -2.95, right: 0.85, up: 1.32 },
			topBackOuter: { forward: -2.95, right: 1.76, up: 1.22 },
			topFrontOuter: { forward: 0.48, right: 1.74, up: 1.14 },
			topFrontInner: { forward: 0.48, right: 0.85, up: 1.2 },
			materials: { default: 'pinkHull', top: 'coralEdge', front: 'darkRecess' },
			partIdentifier: `vanguard-cowl-${side}`,
		})

		if (includeVerticalFins) {
			builder.addMirroredHexahedron({
				side,
				bottomBackInner: { forward: -2.7, right: 1.02, up: 1.16 },
				bottomBackOuter: { forward: -2.7, right: 1.36, up: 1.16 },
				bottomFrontOuter: { forward: -0.2, right: 1.32, up: 1.14 },
				bottomFrontInner: { forward: -0.2, right: 1.06, up: 1.14 },
				topBackInner: { forward: -3.15, right: 1.08, up: 3.1 },
				topBackOuter: { forward: -3.15, right: 1.3, up: 3.1 },
				topFrontOuter: { forward: -2.05, right: 1.28, up: 2.9 },
				topFrontInner: { forward: -2.05, right: 1.1, up: 2.9 },
				materials: { default: 'pinkHull', front: 'coralEdge', back: 'cyanTrim' },
				partIdentifier: `vanguard-fin-${side}`,
				options: { shadeBias: 0.22 },
			})
		}

		const innerNozzleRight = side * 1.24
		builder.addCylinderAlongForward({
			backForward: -3.9,
			frontForward: -2.9,
			rightCenter: innerNozzleRight,
			upCenter: 0.72,
			backRadius: 0.42,
			frontRadius: 0.48,
			segments: 8,
			bodyMaterial: 'steel',
			backCapMaterial: 'darkRecess',
			partIdentifier: `vanguard-inner-nozzle-${side}`,
		})
		thrusters.push({
			position: { forward: -3.96, right: innerNozzleRight, up: 0.72 },
			plumeLength: 2.85,
			plumeRadius: 0.48,
		})

		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: -2.75, right: 1.72, up: -0.45 },
			bottomBackOuter: { forward: -2.55, right: 3.1, up: -0.4 },
			bottomFrontOuter: { forward: 0.4, right: 3.1, up: -0.32 },
			bottomFrontInner: { forward: 1.15, right: 1.72, up: -0.35 },
			topBackInner: { forward: -2.7, right: 1.72, up: 0.28 },
			topBackOuter: { forward: -2.5, right: 3.1, up: 0.18 },
			topFrontOuter: { forward: 0.32, right: 3.1, up: 0.16 },
			topFrontInner: { forward: 1.05, right: 1.72, up: 0.34 },
			materials: { default: 'violetArmor', front: 'pinkHull' },
			partIdentifier: `vanguard-wing-root-${side}`,
		})

		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: -2.55, right: 3.0, up: -0.4 },
			bottomBackOuter: { forward: -2.35, right: 4.65, up: -0.36 },
			bottomFrontOuter: { forward: -0.7, right: 4.65, up: -0.3 },
			bottomFrontInner: { forward: 0.4, right: 3.0, up: -0.32 },
			topBackInner: { forward: -2.5, right: 3.0, up: 0.18 },
			topBackOuter: { forward: -2.3, right: 4.65, up: 0.08 },
			topFrontOuter: { forward: -0.75, right: 4.65, up: 0.08 },
			topFrontInner: { forward: 0.32, right: 3.0, up: 0.16 },
			materials: { default: 'pinkHull', front: 'violetArmor' },
			partIdentifier: `vanguard-wing-outer-${side}`,
		})

		builder.addMirroredPolygon(
			[
				{ forward: -2.18, right: 3.2, up: 0.21 },
				{ forward: -1.52, right: 3.2, up: 0.21 },
				{ forward: -1.62, right: 4.42, up: 0.13 },
				{ forward: -2.24, right: 4.42, up: 0.13 },
			],
			side,
			'cyanTrim',
			`vanguard-wing-cyan-${side}`,
			{ isDecal: true, shadeBias: 0.16 },
		)

		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: -2.55, right: 4.55, up: -0.4 },
			bottomBackOuter: { forward: -2.55, right: 5.0, up: -0.4 },
			bottomFrontOuter: { forward: -0.25, right: 5.0, up: -0.32 },
			bottomFrontInner: { forward: -0.25, right: 4.55, up: -0.32 },
			topBackInner: { forward: -2.5, right: 4.55, up: 0.34 },
			topBackOuter: { forward: -2.5, right: 4.98, up: 0.34 },
			topFrontOuter: { forward: -0.32, right: 4.98, up: 0.26 },
			topFrontInner: { forward: -0.32, right: 4.55, up: 0.26 },
			materials: { default: 'pinkHull', top: 'coralEdge' },
			partIdentifier: `vanguard-wingtip-${side}`,
		})

		const cannonRight = side * 2.45
		const cannonFront = 3.25 - recoilShift
		builder.addCylinderAlongForward({
			backForward: 0.45 - recoilShift,
			frontForward: cannonFront,
			rightCenter: cannonRight,
			upCenter: -0.52,
			backRadius: 0.22,
			frontRadius: 0.22,
			segments: 8,
			bodyMaterial: 'steel',
			frontCapMaterial: 'orangeMuzzle',
			partIdentifier: `vanguard-cannon-${side}`,
		})
		muzzles.push({
			position: { forward: cannonFront + 0.08, right: cannonRight, up: -0.52 },
			radius: 1.1,
		})

		const outerNozzleRight = side * 2.75
		builder.addCylinderAlongForward({
			backForward: -3.35,
			frontForward: -2.45,
			rightCenter: outerNozzleRight,
			upCenter: -0.08,
			backRadius: 0.34,
			frontRadius: 0.38,
			segments: 8,
			bodyMaterial: 'steel',
			backCapMaterial: 'darkRecess',
			partIdentifier: `vanguard-outer-nozzle-${side}`,
		})
		thrusters.push({
			position: { forward: -3.42, right: outerNozzleRight, up: -0.08 },
			plumeLength: 2.1,
			plumeRadius: 0.36,
		})
	}

	return { builder, thrusters, muzzles }
}

// 01. THE EXPLORER (Mage / Science Vessel) — Enterprise-style layered saucer, ventral deflector hull, twin elevated warp nacelles
function buildExplorerEnterpriseMesh(recoilShift: number): PixelShipMeshBundle {
	const builder = new IsometricMeshBuilder()
	const thrusters: ThrusterNozzleAnchor[] = []
	const muzzles: MuzzleGlowAnchor[] = []

	// Wide layered 12-sided Enterprise saucer with stepped concentric inner deck, radial hull seams & rim windows
	const saucerSegments = 12
	const saucerCenterForward = 2.1
	const saucerOuterRadius = 3.55
	const saucerMidRadius = 2.05
	const saucerBaseUp = 0.25

	for (let index = 0; index < saucerSegments; index += 1) {
		const angleA = (index / saucerSegments) * Math.PI * 2
		const angleB = ((index + 1) / saucerSegments) * Math.PI * 2
		const midAngle = (angleA + angleB) * 0.5
		const cosA = Math.cos(angleA)
		const sinA = Math.sin(angleA)
		const cosB = Math.cos(angleB)
		const sinB = Math.sin(angleB)
		const cosM = Math.cos(midAngle)
		const sinM = Math.sin(midAngle)

		// Each saucer wedge gets its own partIdentifier so normal/part crease draws crisp radial Enterprise panel lines!
		builder.addHexahedron({
			bottomBackLeft: {
				forward: saucerCenterForward + cosA * saucerMidRadius,
				right: sinA * saucerMidRadius,
				up: saucerBaseUp - 0.16,
			},
			bottomBackRight: {
				forward: saucerCenterForward + cosB * saucerMidRadius,
				right: sinB * saucerMidRadius,
				up: saucerBaseUp - 0.16,
			},
			bottomFrontRight: {
				forward: saucerCenterForward + cosB * saucerOuterRadius,
				right: sinB * saucerOuterRadius,
				up: saucerBaseUp - 0.18,
			},
			bottomFrontLeft: {
				forward: saucerCenterForward + cosA * saucerOuterRadius,
				right: sinA * saucerOuterRadius,
				up: saucerBaseUp - 0.18,
			},
			topBackLeft: {
				forward: saucerCenterForward + cosA * saucerMidRadius,
				right: sinA * saucerMidRadius,
				up: saucerBaseUp + 0.62,
			},
			topBackRight: {
				forward: saucerCenterForward + cosB * saucerMidRadius,
				right: sinB * saucerMidRadius,
				up: saucerBaseUp + 0.62,
			},
			topFrontRight: {
				forward: saucerCenterForward + cosB * saucerOuterRadius,
				right: sinB * saucerOuterRadius,
				up: saucerBaseUp + 0.26,
			},
			topFrontLeft: {
				forward: saucerCenterForward + cosA * saucerOuterRadius,
				right: sinA * saucerOuterRadius,
				up: saucerBaseUp + 0.26,
			},
			materials: {
				default: 'linerPearl',
				top: 'linerPearl',
				front: 'violetArmor',
			},
			partIdentifier: `explorer-saucer-${index}`,
		})

		// Stepped upper saucer inner collar ring
		builder.addHexahedron({
			bottomBackLeft: {
				forward: saucerCenterForward + cosA * 1.15,
				right: sinA * 1.15,
				up: saucerBaseUp + 0.56,
			},
			bottomBackRight: {
				forward: saucerCenterForward + cosB * 1.15,
				right: sinB * 1.15,
				up: saucerBaseUp + 0.56,
			},
			bottomFrontRight: {
				forward: saucerCenterForward + cosB * (saucerMidRadius + 0.08),
				right: sinB * (saucerMidRadius + 0.08),
				up: saucerBaseUp + 0.54,
			},
			bottomFrontLeft: {
				forward: saucerCenterForward + cosA * (saucerMidRadius + 0.08),
				right: sinA * (saucerMidRadius + 0.08),
				up: saucerBaseUp + 0.54,
			},
			topBackLeft: {
				forward: saucerCenterForward + cosA * 1.25,
				right: sinA * 1.25,
				up: saucerBaseUp + 0.96,
			},
			topBackRight: {
				forward: saucerCenterForward + cosB * 1.25,
				right: sinB * 1.25,
				up: saucerBaseUp + 0.96,
			},
			topFrontRight: {
				forward: saucerCenterForward + cosB * (saucerMidRadius - 0.12),
				right: sinB * (saucerMidRadius - 0.12),
				up: saucerBaseUp + 0.86,
			},
			topFrontLeft: {
				forward: saucerCenterForward + cosA * (saucerMidRadius - 0.12),
				right: sinA * (saucerMidRadius - 0.12),
				up: saucerBaseUp + 0.86,
			},
			materials: { default: 'linerPearl', front: 'violetArmor' },
			partIdentifier: `explorer-collar-${index}`,
		})

		// Flush recessed glowing cyan rim viewport strips & subtle deck navigation sensors
		const rimForward = saucerCenterForward + cosM * (saucerOuterRadius - 0.04)
		const rimRight = sinM * (saucerOuterRadius - 0.04)
		if (index % 2 === 0) {
			builder.addBox({
				minForward: rimForward - 0.14,
				maxForward: rimForward + 0.14,
				minRight: rimRight - 0.14,
				maxRight: rimRight + 0.14,
				minUp: saucerBaseUp - 0.05,
				maxUp: saucerBaseUp + 0.08,
				materials: 'cyanGlow',
				partIdentifier: `explorer-rim-win-${index}`,
				options: { isDecal: true, isEmissive: true },
			})
		}
		if (index === 1 || index === 5 || index === 9) {
			const deckForward = saucerCenterForward + cosM * 2.65
			const deckRight = sinM * 2.65
			builder.addBox({
				minForward: deckForward - 0.18,
				maxForward: deckForward + 0.18,
				minRight: deckRight - 0.18,
				maxRight: deckRight + 0.18,
				minUp: saucerBaseUp + 0.42,
				maxUp: saucerBaseUp + 0.56,
				materials: index === 1 ? 'cyanGlow' : 'orangeMuzzle',
				partIdentifier: `explorer-deck-sensor-${index}`,
				options: { isDecal: true, isEmissive: true },
			})
		}
	}

	// Faceted 2-tier geodesic cyan glass observatory dome atop saucer
	const domeBaseRadius = 1.3
	const domeMidRadius = 0.82
	const domePeak: Vector3D = {
		forward: saucerCenterForward,
		right: 0,
		up: saucerBaseUp + 1.88,
	}
	const domeBaseRing: Vector3D[] = []
	const domeMidRing: Vector3D[] = []
	for (let index = 0; index < 10; index += 1) {
		const angle = (index / 10) * Math.PI * 2
		domeBaseRing.push({
			forward: saucerCenterForward + Math.cos(angle) * domeBaseRadius,
			right: Math.sin(angle) * domeBaseRadius,
			up: saucerBaseUp + 0.94,
		})
		domeMidRing.push({
			forward: saucerCenterForward + Math.cos(angle) * domeMidRadius,
			right: Math.sin(angle) * domeMidRadius,
			up: saucerBaseUp + 1.56,
		})
	}
	for (let index = 0; index < 10; index += 1) {
		const nextIndex = (index + 1) % 10
		builder.addPolygon(
			[
				domeBaseRing[index],
				domeBaseRing[nextIndex],
				domeMidRing[nextIndex],
				domeMidRing[index],
			],
			index % 2 === 0 ? 'cyanGlass' : 'cyanTrim',
			`explorer-dome-lower-${index}`,
			{ shadeBias: 0.22 },
		)
		builder.addPolygon(
			[domeMidRing[index], domeMidRing[nextIndex], domePeak],
			index % 2 === 0 ? 'cyanGlow' : 'cyanGlass',
			`explorer-dome-crown-${index}`,
			{ shadeBias: 0.3 },
		)
	}

	// Aft impulse housing deck plate behind dome
	builder.addBox({
		minForward: -1.3,
		maxForward: 0.6,
		minRight: -0.95,
		maxRight: 0.95,
		minUp: saucerBaseUp + 0.5,
		maxUp: saucerBaseUp + 0.95,
		materials: { default: 'linerPearl', top: 'steel' },
		partIdentifier: 'explorer-impulse-deck',
	})

	// Connecting dorsal neck down to secondary hull
	builder.addHexahedron({
		bottomBackLeft: { forward: -1.5, right: -0.58, up: -0.92 },
		bottomBackRight: { forward: -1.5, right: 0.58, up: -0.92 },
		bottomFrontRight: { forward: 0.55, right: 0.58, up: -0.82 },
		bottomFrontLeft: { forward: 0.55, right: -0.58, up: -0.82 },
		topBackLeft: { forward: -0.9, right: -0.5, up: 0.52 },
		topBackRight: { forward: -0.9, right: 0.5, up: 0.52 },
		topFrontRight: { forward: 0.95, right: 0.5, up: 0.52 },
		topFrontLeft: { forward: 0.95, right: -0.5, up: 0.52 },
		materials: { default: 'violetArmor', top: 'linerPearl' },
		partIdentifier: 'explorer-neck',
	})

	// Lower secondary cylindrical engineering hull with collared glowing cyan front deflector dish
	builder.addCylinderAlongForward({
		backForward: -3.45,
		frontForward: 0.95 - recoilShift * 0.3,
		rightCenter: 0,
		upCenter: -1.08,
		backRadius: 0.56,
		frontRadius: 0.96,
		segments: 12,
		bodyMaterial: 'linerPearl',
		frontCapMaterial: 'darkRecess',
		backCapMaterial: 'darkRecess',
		partIdentifier: 'explorer-secondary-hull',
	})
	builder.addCylinderAlongForward({
		backForward: 0.85 - recoilShift * 0.3,
		frontForward: 1.12 - recoilShift * 0.3,
		rightCenter: 0,
		upCenter: -1.08,
		backRadius: 0.72,
		frontRadius: 0.62,
		segments: 12,
		bodyMaterial: 'cyanTrim',
		frontCapMaterial: 'cyanGlow',
		partIdentifier: 'explorer-deflector-dish',
		options: { isEmissive: true },
	})

	// Twin swept-up diagonal nacelle pylons + elevated glowing warp nacelles with red-orange Bussard domes & blue warp flames
	for (const side of [-1, 1] as const) {
		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: -2.6, right: 0.44, up: -0.82 },
			bottomBackOuter: { forward: -3.0, right: 2.45, up: 1.55 },
			bottomFrontOuter: { forward: -1.65, right: 2.45, up: 1.55 },
			bottomFrontInner: { forward: -1.15, right: 0.44, up: -0.82 },
			topBackInner: { forward: -2.6, right: 0.44, up: -0.35 },
			topBackOuter: { forward: -3.0, right: 2.45, up: 1.98 },
			topFrontOuter: { forward: -1.65, right: 2.45, up: 1.98 },
			topFrontInner: { forward: -1.15, right: 0.44, up: -0.35 },
			materials: { default: 'violetArmor', front: 'linerPearl' },
			partIdentifier: `explorer-pylon-${side}`,
		})

		const nacelleRight = side * 2.65
		const nacelleUp = 2.1
		// Sleek main warp nacelle cylinder
		builder.addCylinderAlongForward({
			backForward: -4.65,
			frontForward: -0.65 - recoilShift * 0.35,
			rightCenter: nacelleRight,
			upCenter: nacelleUp,
			backRadius: 0.48,
			frontRadius: 0.62,
			segments: 12,
			bodyMaterial: 'linerPearl',
			frontCapMaterial: 'cyanTrim',
			backCapMaterial: 'darkRecess',
			partIdentifier: `explorer-nacelle-${side}`,
		})
		// Cyan collar band behind orange Bussard dome
		builder.addCylinderAlongForward({
			backForward: -1.05 - recoilShift * 0.35,
			frontForward: -0.65 - recoilShift * 0.35,
			rightCenter: nacelleRight,
			upCenter: nacelleUp,
			backRadius: 0.65,
			frontRadius: 0.64,
			segments: 12,
			bodyMaterial: 'cyanTrim',
			partIdentifier: `explorer-bussard-collar-${side}`,
		})
		// Rounded glowing orange Bussard collector dome
		builder.addCylinderAlongForward({
			backForward: -0.65 - recoilShift * 0.35,
			frontForward: -0.15 - recoilShift * 0.35,
			rightCenter: nacelleRight,
			upCenter: nacelleUp,
			backRadius: 0.58,
			frontRadius: 0.34,
			segments: 12,
			bodyMaterial: 'orangeMuzzle',
			frontCapMaterial: 'orangeMuzzle',
			partIdentifier: `explorer-bussard-dome-${side}`,
			options: { isEmissive: true },
		})
		// Rear nacelle dorsal fin cap
		builder.addBox({
			minForward: -4.45,
			maxForward: -3.25,
			minRight: nacelleRight - 0.14,
			maxRight: nacelleRight + 0.14,
			minUp: nacelleUp + 0.44,
			maxUp: nacelleUp + 0.82,
			materials: 'linerPearl',
			partIdentifier: `explorer-nacelle-fin-${side}`,
		})

		// Sleek glowing cyan warp plasma strip inset along the vertical sides (preserving the pearly-pink nacelle top!)
		builder.addBox({
			minForward: -4.15,
			maxForward: -1.25,
			minRight: nacelleRight - 0.62,
			maxRight: nacelleRight + 0.62,
			minUp: nacelleUp - 0.14,
			maxUp: nacelleUp + 0.12,
			materials: {
				default: 'cyanGlow',
				top: 'linerPearl',
				bottom: 'violetArmor',
			},
			partIdentifier: `explorer-warp-glow-${side}`,
			options: { isDecal: true },
		})

		muzzles.push({
			position: {
				forward: -0.12 - recoilShift * 0.35,
				right: nacelleRight,
				up: nacelleUp,
			},
			radius: 1.0,
		})
		thrusters.push({
			position: { forward: -4.72, right: nacelleRight, up: nacelleUp },
			plumeLength: 2.9,
			plumeRadius: 0.5,
			plumeColor: 'cyan',
		})
	}

	return { builder, thrusters, muzzles }
}

// 02. THE SMUGGLER (Rogue / Freighter) — Millennium Falcon-style asymmetrical tan/cream saucer, twin mandibles, offset cockpit tube & colorful cargo containers
function buildSmugglerFreighterMesh(recoilShift: number): PixelShipMeshBundle {
	const builder = new IsometricMeshBuilder()
	const thrusters: ThrusterNozzleAnchor[] = []
	const muzzles: MuzzleGlowAnchor[] = []

	// Wide hexagonal battered tan/cream freighter saucer hull
	builder.addHexahedron({
		bottomBackLeft: { forward: -3.35, right: -3.15, up: -0.55 },
		bottomBackRight: { forward: -3.35, right: 3.15, up: -0.55 },
		bottomFrontRight: { forward: 1.65, right: 3.45, up: -0.48 },
		bottomFrontLeft: { forward: 1.65, right: -3.45, up: -0.48 },
		topBackLeft: { forward: -3.2, right: -2.95, up: 0.72 },
		topBackRight: { forward: -3.2, right: 2.95, up: 0.72 },
		topFrontRight: { forward: 1.55, right: 3.2, up: 0.56 },
		topFrontLeft: { forward: 1.55, right: -3.2, up: 0.56 },
		materials: { default: 'sandTan', right: 'steel', left: 'steel' },
		partIdentifier: 'smuggler-saucer',
	})

	// Central dorsal spine ridge & miniature dorsal quad-turret
	builder.addBox({
		minForward: -2.2,
		maxForward: 2.65,
		minRight: -0.82,
		maxRight: 0.82,
		minUp: 0.55,
		maxUp: 1.05,
		materials: { default: 'sandTan', top: 'sandTan', front: 'cargoOrange' },
		partIdentifier: 'smuggler-spine',
	})
	builder.addBox({
		minForward: -0.7,
		maxForward: 0.55,
		minRight: -0.68,
		maxRight: 0.68,
		minUp: 1.02,
		maxUp: 1.48,
		materials: { default: 'sandTan', top: 'steel' },
		partIdentifier: 'smuggler-turret',
	})
	// Twin mini laser barrels on central dorsal turret
	for (const gunRight of [-0.18, 0.18]) {
		builder.addCylinderAlongForward({
			backForward: 0.45,
			frontForward: 1.25 - recoilShift * 0.3,
			rightCenter: gunRight,
			upCenter: 1.32,
			backRadius: 0.08,
			frontRadius: 0.07,
			segments: 6,
			bodyMaterial: 'steel',
			partIdentifier: `smuggler-dorsal-gun-${gunRight}`,
		})
	}

	// Twin tapered forward loading mandibles with recessed circular wells & glowing amber headlights
	for (const side of [-1, 1] as const) {
		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: 1.35, right: 0.68, up: -0.46 },
			bottomBackOuter: { forward: 1.35, right: 2.85, up: -0.46 },
			bottomFrontOuter: { forward: 4.95, right: 1.42, up: -0.32 },
			bottomFrontInner: { forward: 4.95, right: 0.68, up: -0.32 },
			topBackInner: { forward: 1.4, right: 0.68, up: 0.54 },
			topBackOuter: { forward: 1.4, right: 2.65, up: 0.44 },
			topFrontOuter: { forward: 4.85, right: 1.34, up: 0.14 },
			topFrontInner: { forward: 4.85, right: 0.68, up: 0.18 },
			materials: { default: 'sandTan', front: 'orangeMuzzle' },
			partIdentifier: `smuggler-mandible-${side}`,
		})
		// Recessed circular maintenance well on each mandible
		builder.addBox({
			minForward: 2.85,
			maxForward: 3.45,
			minRight: side === 1 ? 1.1 : -1.7,
			maxRight: side === 1 ? 1.7 : -1.1,
			minUp: 0.3,
			maxUp: 0.46,
			materials: 'darkRecess',
			partIdentifier: `smuggler-well-${side}`,
			options: { isDecal: true },
		})
		muzzles.push({
			position: { forward: 4.98 - recoilShift * 0.3, right: side * 1.02, up: -0.05 },
			radius: 0.85,
		})

		// Round side docking airlock cylinders on left & right hull rims
		builder.addBox({
			minForward: -1.15,
			maxForward: 0.35,
			minRight: side === 1 ? 3.1 : -3.95,
			maxRight: side === 1 ? 3.95 : -3.1,
			minUp: -0.42,
			maxUp: 0.58,
			materials: { default: 'steel', right: 'darkRecess', left: 'darkRecess' },
			partIdentifier: `smuggler-dock-${side}`,
		})
	}

	// Iconic ASYMMETRIC curved corridor + conical multi-pane cockpit pod jutting out the port (-right) cheek!
	builder.addHexahedron({
		bottomBackLeft: { forward: 0.55, right: -4.25, up: -0.15 },
		bottomBackRight: { forward: 0.55, right: -2.4, up: -0.15 },
		bottomFrontRight: { forward: 2.35, right: -2.6, up: -0.1 },
		bottomFrontLeft: { forward: 2.35, right: -4.35, up: -0.1 },
		topBackLeft: { forward: 0.55, right: -4.15, up: 0.88 },
		topBackRight: { forward: 0.55, right: -2.4, up: 0.88 },
		topFrontRight: { forward: 2.25, right: -2.6, up: 0.82 },
		topFrontLeft: { forward: 2.25, right: -4.25, up: 0.82 },
		materials: { default: 'sandTan', top: 'sandTan' },
		partIdentifier: 'smuggler-cockpit-arm',
	})
	builder.addCylinderAlongForward({
		backForward: 1.9,
		frontForward: 3.35,
		rightCenter: -3.55,
		upCenter: 0.38,
		backRadius: 0.7,
		frontRadius: 0.66,
		segments: 12,
		bodyMaterial: 'sandTan',
		frontCapMaterial: 'darkRecess',
		partIdentifier: 'smuggler-cockpit-collar',
	})
	builder.addCylinderAlongForward({
		backForward: 3.35,
		frontForward: 4.3,
		rightCenter: -3.55,
		upCenter: 0.38,
		backRadius: 0.64,
		frontRadius: 0.36,
		segments: 12,
		bodyMaterial: 'cyanGlass',
		frontCapMaterial: 'canopyFrame',
		partIdentifier: 'smuggler-cockpit-cone',
	})

	// 5 colorful corrugated deck cargo containers (Blue, Orange, Green on starboard; Yellow + Blue on port!)
	const cargoBoxes: Array<{
		minF: number
		maxF: number
		minR: number
		maxR: number
		material: string
	}> = [
		{ minF: 1.55, maxF: 2.65, minR: 0.92, maxR: 2.28, material: 'cargoBlue' },
		{ minF: 0.45, maxF: 1.48, minR: 1.0, maxR: 2.35, material: 'cargoOrange' },
		{ minF: -0.65, maxF: 0.38, minR: 1.0, maxR: 2.35, material: 'cargoGreen' },
		{ minF: 1.15, maxF: 2.22, minR: -2.3, maxR: -1.0, material: 'hazardYellow' },
		{ minF: 0.05, maxF: 1.08, minR: -2.25, maxR: -1.0, material: 'cargoBlue' },
	]
	for (let index = 0; index < cargoBoxes.length; index += 1) {
		const crate = cargoBoxes[index]
		builder.addBox({
			minForward: crate.minF,
			maxForward: crate.maxF,
			minRight: crate.minR,
			maxRight: crate.maxR,
			minUp: 0.56,
			maxUp: 1.38,
			materials: crate.material,
			partIdentifier: `smuggler-crate-${index}`,
		})
	}

	// Exposed rear engine manifold with ribbed exhaust pipes + 3 chunky orange-capped thruster housings
	builder.addBox({
		minForward: -3.55,
		maxForward: -1.75,
		minRight: -1.2,
		maxRight: 1.2,
		minUp: 0.55,
		maxUp: 1.18,
		materials: 'darkRecess',
		partIdentifier: 'smuggler-engine-bay',
	})
	for (const pipeRight of [-0.65, 0, 0.65]) {
		builder.addCylinderAlongForward({
			backForward: -3.35,
			frontForward: -1.95,
			rightCenter: pipeRight,
			upCenter: 1.08,
			backRadius: 0.22,
			frontRadius: 0.22,
			segments: 8,
			bodyMaterial: 'steel',
			partIdentifier: `smuggler-pipe-${pipeRight}`,
		})
	}

	for (const thrusterRight of [-2.15, 0, 2.15]) {
		if (thrusterRight !== 0) {
			builder.addBox({
				minForward: -3.55,
				maxForward: -2.15,
				minRight: thrusterRight - 0.68,
				maxRight: thrusterRight + 0.68,
				minUp: 0.35,
				maxUp: 1.18,
				materials: 'cargoOrange',
				partIdentifier: `smuggler-pod-${thrusterRight}`,
			})
		}
		builder.addCylinderAlongForward({
			backForward: -4.25,
			frontForward: -3.3,
			rightCenter: thrusterRight,
			upCenter: 0.35,
			backRadius: 0.56,
			frontRadius: 0.64,
			segments: 10,
			bodyMaterial: 'steel',
			backCapMaterial: 'darkRecess',
			partIdentifier: `smuggler-nozzle-${thrusterRight}`,
		})
		thrusters.push({
			position: { forward: -4.32, right: thrusterRight, up: 0.35 },
			plumeLength: 2.95,
			plumeRadius: 0.6,
			plumeColor: 'orange',
		})
	}

	return { builder, thrusters, muzzles }
}

// 03. THE DESTROYER (Warrior / Combat) — Heavy crimson split-prow battlecruiser, twin deck gun turrets & tall stepped rear bridge tower
function buildDestroyerCruiserMesh(recoilShift: number): PixelShipMeshBundle {
	const builder = new IsometricMeshBuilder()
	const thrusters: ThrusterNozzleAnchor[] = []
	const muzzles: MuzzleGlowAnchor[] = []

	// Broad heavy rear wedge hull
	builder.addHexahedron({
		bottomBackLeft: { forward: -3.55, right: -3.85, up: -0.62 },
		bottomBackRight: { forward: -3.55, right: 3.85, up: -0.62 },
		bottomFrontRight: { forward: 0.9, right: 3.3, up: -0.55 },
		bottomFrontLeft: { forward: 0.9, right: -3.3, up: -0.55 },
		topBackLeft: { forward: -3.4, right: -3.6, up: 0.85 },
		topBackRight: { forward: -3.4, right: 3.6, up: 0.85 },
		topFrontRight: { forward: 0.85, right: 3.05, up: 0.72 },
		topFrontLeft: { forward: 0.85, right: -3.05, up: 0.72 },
		materials: { default: 'crimsonHull', right: 'crimsonHull', left: 'crimsonHull' },
		partIdentifier: 'destroyer-main-hull',
	})

	// Central armored citadel superstructure deck
	builder.addHexahedron({
		bottomBackLeft: { forward: -2.9, right: -1.75, up: 0.72 },
		bottomBackRight: { forward: -2.9, right: 1.75, up: 0.72 },
		bottomFrontRight: { forward: 1.9, right: 0.95, up: 0.55 },
		bottomFrontLeft: { forward: 1.9, right: -0.95, up: 0.55 },
		topBackLeft: { forward: -2.75, right: -1.35, up: 1.48 },
		topBackRight: { forward: -2.75, right: 1.35, up: 1.48 },
		topFrontRight: { forward: 1.6, right: 0.74, up: 1.05 },
		topFrontLeft: { forward: 1.6, right: -0.74, up: 1.05 },
		materials: { default: 'crimsonHull', top: 'coralEdge' },
		partIdentifier: 'destroyer-citadel',
	})

	// Iconic TALL STEPPED REAR COMMAND BRIDGE TOWER (Star Destroyer silhouette!)
	builder.addBox({
		minForward: -2.85,
		maxForward: -1.55,
		minRight: -0.82,
		maxRight: 0.82,
		minUp: 1.42,
		maxUp: 2.55,
		materials: 'crimsonHull',
		partIdentifier: 'destroyer-tower-neck',
	})
	builder.addBox({
		minForward: -2.95,
		maxForward: -1.45,
		minRight: -1.52,
		maxRight: 1.52,
		minUp: 2.48,
		maxUp: 3.18,
		materials: {
			default: 'crimsonHull',
			top: 'coralEdge',
			front: 'cyanGlow',
		},
		partIdentifier: 'destroyer-bridge-head',
	})
	builder.addBox({
		minForward: -1.52,
		maxForward: -1.36,
		minRight: -1.28,
		maxRight: 1.28,
		minUp: 2.66,
		maxUp: 2.98,
		materials: 'cyanGlow',
		partIdentifier: 'destroyer-bridge-visor',
		options: { isDecal: true, isEmissive: true },
	})
	// Twin bridge comm antennas + radar dome atop command tower
	builder.addBox({
		minForward: -2.45,
		maxForward: -2.25,
		minRight: -1.05,
		maxRight: -0.85,
		minUp: 3.16,
		maxUp: 4.15,
		materials: 'steel',
		partIdentifier: 'destroyer-antenna-left',
	})
	builder.addBox({
		minForward: -2.45,
		maxForward: -2.25,
		minRight: 0.85,
		maxRight: 1.05,
		minUp: 3.16,
		maxUp: 3.92,
		materials: 'steel',
		partIdentifier: 'destroyer-antenna-right',
	})
	builder.addBox({
		minForward: -2.25,
		maxForward: -1.78,
		minRight: -1.38,
		maxRight: -0.95,
		minUp: 3.16,
		maxUp: 3.56,
		materials: 'linerPearl',
		partIdentifier: 'destroyer-radar-dome',
	})
	// Recessed forward armored bridge window on citadel slope
	builder.addBox({
		minForward: 0.45,
		maxForward: 1.2,
		minRight: -0.45,
		maxRight: 0.45,
		minUp: 1.12,
		maxUp: 1.38,
		materials: 'cyanGlass',
		partIdentifier: 'destroyer-forward-window',
		options: { isDecal: true },
	})

	// Long twin-split armored bow prows + twin steel dual-barrel deck gun turrets!
	for (const side of [-1, 1] as const) {
		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: 0.5, right: 0.72, up: -0.52 },
			bottomBackOuter: { forward: 0.5, right: 2.7, up: -0.52 },
			bottomFrontOuter: { forward: 5.25, right: 1.52, up: -0.32 },
			bottomFrontInner: { forward: 5.25, right: 0.72, up: -0.32 },
			topBackInner: { forward: 0.55, right: 0.72, up: 0.68 },
			topBackOuter: { forward: 0.55, right: 2.55, up: 0.58 },
			topFrontOuter: { forward: 5.15, right: 1.42, up: 0.22 },
			topFrontInner: { forward: 5.15, right: 0.72, up: 0.26 },
			materials: {
				default: 'crimsonHull',
				top: 'crimsonHull',
				front: 'cyanTrim',
			},
			partIdentifier: `destroyer-prow-${side}`,
		})

		// Twin heavy steel dual-barrel gun turrets perched on each bow prow!
		const turretRight = side * 1.55
		builder.addBox({
			minForward: 0.75,
			maxForward: 1.95,
			minRight: turretRight - 0.58,
			maxRight: turretRight + 0.58,
			minUp: 0.58,
			maxUp: 1.28,
			materials: 'steel',
			partIdentifier: `destroyer-turret-${side}`,
		})
		for (const barrelOffset of [-0.22, 0.22]) {
			const barrelRight = turretRight + barrelOffset
			const barrelFront = 3.55 - recoilShift
			builder.addCylinderAlongForward({
				backForward: 1.75 - recoilShift,
				frontForward: barrelFront,
				rightCenter: barrelRight,
				upCenter: 1.0,
				backRadius: 0.14,
				frontRadius: 0.12,
				segments: 6,
				bodyMaterial: 'steel',
				frontCapMaterial: 'orangeMuzzle',
				partIdentifier: `destroyer-barrel-${side}-${barrelOffset}`,
			})
			muzzles.push({
				position: { forward: barrelFront + 0.06, right: barrelRight, up: 1.0 },
				radius: 0.8,
			})
		}

		// Side missile bay with 4 visible red-tipped missiles + triple flank armor radiator vents
		builder.addBox({
			minForward: -2.05,
			maxForward: -0.45,
			minRight: side === 1 ? 3.45 : -3.98,
			maxRight: side === 1 ? 3.98 : -3.45,
			minUp: -0.28,
			maxUp: 0.48,
			materials: 'darkRecess',
			partIdentifier: `destroyer-missile-bay-${side}`,
		})
		for (const missileUp of [-0.08, 0.24]) {
			builder.addCylinderAlongForward({
				backForward: -1.8,
				frontForward: -0.25,
				rightCenter: side * 3.72,
				upCenter: missileUp,
				backRadius: 0.14,
				frontRadius: 0.08,
				segments: 6,
				bodyMaterial: 'steel',
				frontCapMaterial: 'orangeMuzzle',
				partIdentifier: `destroyer-missile-${side}-${missileUp}`,
			})
		}
		for (let ventIndex = 0; ventIndex < 3; ventIndex += 1) {
			builder.addBox({
				minForward: -2.65 + ventIndex * 0.48,
				maxForward: -2.35 + ventIndex * 0.48,
				minRight: side === 1 ? 1.95 : -3.15,
				maxRight: side === 1 ? 3.15 : -1.95,
				minUp: 0.78,
				maxUp: 1.05,
				materials: 'steel',
				partIdentifier: `destroyer-vent-${side}-${ventIndex}`,
			})
		}
	}

	// Massive triple rear thruster bank (blue outer ion flames + blazing orange center flame!)
	const nozzles: Array<{
		right: number
		radius: number
		plume: number
		plumeColor: ThrusterPlumePalette
	}> = [
		{ right: -2.15, radius: 0.56, plume: 2.75, plumeColor: 'cyan' },
		{ right: 0, radius: 0.82, plume: 3.5, plumeColor: 'orange' },
		{ right: 2.15, radius: 0.56, plume: 2.75, plumeColor: 'cyan' },
	]
	for (const nozzle of nozzles) {
		builder.addCylinderAlongForward({
			backForward: -4.35,
			frontForward: -3.4,
			rightCenter: nozzle.right,
			upCenter: 0.22,
			backRadius: nozzle.radius * 0.9,
			frontRadius: nozzle.radius,
			segments: 10,
			bodyMaterial: 'steel',
			backCapMaterial: 'darkRecess',
			partIdentifier: `destroyer-nozzle-${nozzle.right}`,
		})
		thrusters.push({
			position: { forward: -4.42, right: nozzle.right, up: 0.22 },
			plumeLength: nozzle.plume,
			plumeRadius: nozzle.radius,
			plumeColor: nozzle.plumeColor,
		})
	}

	return { builder, thrusters, muzzles }
}

// 04. THE MINER (Crafter / Industrial) — Twin massive spiral steel front drill cones, yellow/black hazard stripes, boxy cab & quad work thrusters
function buildMinerHarvesterMesh(recoilShift: number): PixelShipMeshBundle {
	const builder = new IsometricMeshBuilder()
	const thrusters: ThrusterNozzleAnchor[] = []
	const muzzles: MuzzleGlowAnchor[] = []

	// Central boxy industrial armored cockpit cab with framed split dual cyan windshields!
	builder.addBox({
		minForward: -2.95,
		maxForward: 2.45,
		minRight: -1.15,
		maxRight: 1.15,
		minUp: -0.48,
		maxUp: 1.05,
		materials: { default: 'crimsonHull', top: 'pinkHull', front: 'crimsonHull' },
		partIdentifier: 'miner-cab',
	})
	// Sloped upper cab visor frame + recessed dual cyan windshield panes
	builder.addHexahedron({
		bottomBackLeft: { forward: 1.4, right: -0.96, up: 0.42 },
		bottomBackRight: { forward: 1.4, right: 0.96, up: 0.42 },
		bottomFrontRight: { forward: 2.52, right: 0.96, up: 0.34 },
		bottomFrontLeft: { forward: 2.52, right: -0.96, up: 0.34 },
		topBackLeft: { forward: 1.4, right: -0.92, up: 1.08 },
		topBackRight: { forward: 1.4, right: 0.92, up: 1.08 },
		topFrontRight: { forward: 2.28, right: 0.92, up: 0.96 },
		topFrontLeft: { forward: 2.28, right: -0.92, up: 0.96 },
		materials: { default: 'crimsonHull', front: 'cyanGlass' },
		partIdentifier: 'miner-cab-upper-window',
	})
	builder.addBox({
		minForward: 2.38,
		maxForward: 2.52,
		minRight: -0.78,
		maxRight: 0.78,
		minUp: -0.14,
		maxUp: 0.24,
		materials: 'cyanGlass',
		partIdentifier: 'miner-cab-lower-window',
		options: { isDecal: true },
	})
	builder.addBox({
		minForward: 2.4,
		maxForward: 2.52,
		minRight: -0.42,
		maxRight: 0.42,
		minUp: -0.38,
		maxUp: -0.22,
		materials: 'orangeMuzzle',
		partIdentifier: 'miner-cab-grille-light',
		options: { isDecal: true, isEmissive: true },
	})

	// Exposed twin golden hydraulic pipes & dark engine core behind cab
	builder.addBox({
		minForward: -1.65,
		maxForward: 0.45,
		minRight: -0.88,
		maxRight: 0.88,
		minUp: 0.76,
		maxUp: 1.18,
		materials: 'darkRecess',
		partIdentifier: 'miner-spine-pipes',
	})
	for (const pipeRight of [-0.55, 0.55]) {
		builder.addCylinderAlongForward({
			backForward: -1.55,
			frontForward: 0.55,
			rightCenter: pipeRight,
			upCenter: 1.24,
			backRadius: 0.14,
			frontRadius: 0.14,
			segments: 6,
			bodyMaterial: 'goldTrim',
			partIdentifier: `miner-gold-pipe-${pipeRight}`,
		})
	}

	// Rear industrial generator block
	builder.addBox({
		minForward: -3.55,
		maxForward: -1.45,
		minRight: -1.45,
		maxRight: 1.45,
		minUp: -0.45,
		maxUp: 1.38,
		materials: { default: 'crimsonHull', top: 'pinkHull' },
		partIdentifier: 'miner-rear-block',
	})

	for (const side of [-1, 1] as const) {
		const armRight = side * 2.15

		// Twin heavy forward drill-housing chassis arms with YELLOW/BLACK HAZARD STRIPES!
		builder.addBox({
			minForward: -0.25,
			maxForward: 2.85,
			minRight: armRight - 0.92,
			maxRight: armRight + 0.92,
			minUp: -0.62,
			maxUp: 1.12,
			materials: { default: 'crimsonHull', top: 'pinkHull' },
			partIdentifier: `miner-drill-arm-${side}`,
		})

		// Crisp alternating yellow & dark-recess industrial hazard stripes across top/front of each drill arm!
		for (let stripeIndex = 0; stripeIndex < 4; stripeIndex += 1) {
			const stripeForward = 0.25 + stripeIndex * 0.62
			builder.addBox({
				minForward: stripeForward,
				maxForward: stripeForward + 0.34,
				minRight: armRight - 0.94,
				maxRight: armRight + 0.94,
				minUp: 1.08,
				maxUp: 1.22,
				materials: stripeIndex % 2 === 0 ? 'hazardYellow' : 'darkRecess',
				partIdentifier: `miner-hazard-${side}-${stripeIndex}`,
				options: { isDecal: true },
			})
		}

		// TWO MASSIVE STEPPED SPIRAL AUGER DRILL CONES projecting forward (alternating flared steel threads & dark recesses)!
		const drillShift = recoilShift * 0.35
		const drillTiers = [
			{ back: 2.75, front: 3.35, backR: 1.0, frontR: 0.9, mat: 'crimsonHull' },
			{ back: 3.32, front: 3.72, backR: 1.06, frontR: 0.82, mat: 'steel' },
			{ back: 3.7, front: 4.02, backR: 0.76, frontR: 0.72, mat: 'darkRecess' },
			{ back: 4.0, front: 4.44, backR: 0.94, frontR: 0.66, mat: 'steel' },
			{ back: 4.42, front: 4.7, backR: 0.58, frontR: 0.54, mat: 'darkRecess' },
			{ back: 4.68, front: 5.14, backR: 0.74, frontR: 0.46, mat: 'steel' },
			{ back: 5.12, front: 5.42, backR: 0.4, frontR: 0.36, mat: 'darkRecess' },
			{ back: 5.4, front: 6.18, backR: 0.5, frontR: 0.08, mat: 'steel' },
		]
		for (let tierIndex = 0; tierIndex < drillTiers.length; tierIndex += 1) {
			const tier = drillTiers[tierIndex]
			builder.addCylinderAlongForward({
				backForward: tier.back - drillShift,
				frontForward: tier.front - drillShift,
				rightCenter: armRight,
				upCenter: 0.22,
				backRadius: tier.backR,
				frontRadius: tier.frontR,
				segments: 10,
				bodyMaterial: tier.mat,
				frontCapMaterial: 'steel',
				partIdentifier: `miner-drill-${side}-${tierIndex}`,
			})
		}

		// Dual bolted steel ore crates on outer arm flank
		for (const crateF of [0.15, 1.32]) {
			builder.addBox({
				minForward: crateF,
				maxForward: crateF + 0.95,
				minRight: side === 1 ? armRight + 0.86 : armRight - 1.42,
				maxRight: side === 1 ? armRight + 1.42 : armRight - 0.86,
				minUp: -0.45,
				maxUp: 0.38,
				materials: { default: 'steel', top: 'canopyFrame' },
				partIdentifier: `miner-ore-box-${side}-${crateF}`,
			})
		}

		// Twin stacked rear heavy work thruster pods on each side
		const podRight = side * 2.55
		builder.addBox({
			minForward: -3.55,
			maxForward: -1.15,
			minRight: podRight - 0.82,
			maxRight: podRight + 0.82,
			minUp: -0.58,
			maxUp: 1.24,
			materials: { default: 'crimsonHull', front: 'darkRecess' },
			partIdentifier: `miner-thruster-pod-${side}`,
		})
		for (const nozzleUp of [-0.08, 0.74]) {
			builder.addCylinderAlongForward({
				backForward: -4.25,
				frontForward: -3.45,
				rightCenter: podRight,
				upCenter: nozzleUp,
				backRadius: 0.38,
				frontRadius: 0.44,
				segments: 8,
				bodyMaterial: 'steel',
				backCapMaterial: 'darkRecess',
				partIdentifier: `miner-nozzle-${side}-${nozzleUp}`,
			})
			thrusters.push({
				position: { forward: -4.32, right: podRight, up: nozzleUp },
				plumeLength: 2.55,
				plumeRadius: 0.42,
				plumeColor: 'orange',
			})
		}
	}

	return { builder, thrusters, muzzles }
}

// 05. THE STEALTH FIGHTER (Assassin / Infiltrator) — Obsidian-charcoal razor delta interceptor with glowing neon-violet circuit trim & twin canted fins
function buildStealthFighterMesh(
	recoilShift: number,
	includeVerticalFins: boolean,
): PixelShipMeshBundle {
	const builder = new IsometricMeshBuilder()
	const thrusters: ThrusterNozzleAnchor[] = []
	const muzzles: MuzzleGlowAnchor[] = []

	// Razor faceted obsidian central fuselage
	builder.addHexahedron({
		bottomBackLeft: { forward: -3.1, right: -1.05, up: -0.42 },
		bottomBackRight: { forward: -3.1, right: 1.05, up: -0.42 },
		bottomFrontRight: { forward: 4.5, right: 0.36, up: -0.24 },
		bottomFrontLeft: { forward: 4.5, right: -0.36, up: -0.24 },
		topBackLeft: { forward: -2.95, right: -0.82, up: 0.86 },
		topBackRight: { forward: -2.95, right: 0.82, up: 0.86 },
		topFrontRight: { forward: 4.3, right: 0.24, up: 0.14 },
		topFrontLeft: { forward: 4.3, right: -0.24, up: 0.14 },
		materials: 'obsidianStealth',
		partIdentifier: 'stealth-core',
	})

	// Dark violet-tinted stealth canopy
	builder.addHexahedron({
		bottomBackLeft: { forward: 0.05, right: -0.72, up: 0.64 },
		bottomBackRight: { forward: 0.05, right: 0.72, up: 0.64 },
		bottomFrontRight: { forward: 3.1, right: 0.32, up: 0.36 },
		bottomFrontLeft: { forward: 3.1, right: -0.32, up: 0.36 },
		topBackLeft: { forward: 0.35, right: -0.42, up: 1.38 },
		topBackRight: { forward: 0.35, right: 0.42, up: 1.38 },
		topFrontRight: { forward: 2.75, right: 0.2, up: 0.66 },
		topFrontLeft: { forward: 2.75, right: -0.2, up: 0.66 },
		materials: { default: 'violetNeon', top: 'violetArmor' },
		partIdentifier: 'stealth-canopy',
		options: { shadeBias: 0.16 },
	})

	for (const side of [-1, 1] as const) {
		// Razor needle forward stealth strakes
		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: 0.15, right: 0.72, up: -0.38 },
			bottomBackOuter: { forward: 0.15, right: 1.85, up: -0.36 },
			bottomFrontOuter: { forward: 5.45, right: 0.92, up: -0.18 },
			bottomFrontInner: { forward: 5.45, right: 0.56, up: -0.18 },
			topBackInner: { forward: 0.2, right: 0.72, up: 0.54 },
			topBackOuter: { forward: 0.2, right: 1.75, up: 0.38 },
			topFrontOuter: { forward: 5.32, right: 0.86, up: 0.02 },
			topFrontInner: { forward: 5.32, right: 0.6, up: 0.06 },
			materials: 'obsidianStealth',
			partIdentifier: `stealth-strake-${side}`,
		})

		// Angular stealth engine intakes with glowing neon-violet lip!
		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: -3.2, right: 0.85, up: 0.25 },
			bottomBackOuter: { forward: -3.2, right: 1.95, up: 0.25 },
			bottomFrontOuter: { forward: 0.6, right: 1.85, up: 0.25 },
			bottomFrontInner: { forward: 0.6, right: 0.85, up: 0.25 },
			topBackInner: { forward: -3.1, right: 0.92, up: 1.32 },
			topBackOuter: { forward: -3.1, right: 1.85, up: 1.18 },
			topFrontOuter: { forward: 0.52, right: 1.76, up: 1.12 },
			topFrontInner: { forward: 0.52, right: 0.92, up: 1.22 },
			materials: { default: 'obsidianStealth', front: 'violetNeon' },
			partIdentifier: `stealth-intake-${side}`,
		})

		// Sharp angular delta stealth wings with glowing neon-violet circuit lines
		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: -2.65, right: 1.75, up: -0.34 },
			bottomBackOuter: { forward: -2.55, right: 5.35, up: -0.22 },
			bottomFrontOuter: { forward: -0.95, right: 5.35, up: -0.18 },
			bottomFrontInner: { forward: 1.45, right: 1.65, up: -0.28 },
			topBackInner: { forward: -2.6, right: 1.75, up: 0.28 },
			topBackOuter: { forward: -2.5, right: 5.3, up: 0.08 },
			topFrontOuter: { forward: -0.98, right: 5.3, up: 0.08 },
			topFrontInner: { forward: 1.4, right: 1.65, up: 0.34 },
			materials: 'obsidianStealth',
			partIdentifier: `stealth-wing-${side}`,
		})

		// Glowing neon-violet circuit trim along wing edge
		builder.addMirroredPolygon(
			[
				{ forward: 0.55, right: 1.85, up: 0.36 },
				{ forward: 0.88, right: 1.85, up: 0.36 },
				{ forward: -1.25, right: 5.0, up: 0.14 },
				{ forward: -1.58, right: 5.0, up: 0.14 },
			],
			side,
			'violetNeon',
			`stealth-neon-line-${side}`,
			{ isDecal: true, isEmissive: true },
		)

		// Tall canted twin stealth tail fins with neon-violet trailing patch
		if (includeVerticalFins) {
			builder.addMirroredHexahedron({
				side,
				bottomBackInner: { forward: -2.8, right: 1.15, up: 1.18 },
				bottomBackOuter: { forward: -2.8, right: 1.5, up: 1.18 },
				bottomFrontOuter: { forward: -0.25, right: 1.45, up: 1.14 },
				bottomFrontInner: { forward: -0.25, right: 1.18, up: 1.14 },
				topBackInner: { forward: -3.25, right: 1.4, up: 3.15 },
				topBackOuter: { forward: -3.25, right: 1.65, up: 3.15 },
				topFrontOuter: { forward: -2.05, right: 1.62, up: 2.9 },
				topFrontInner: { forward: -2.05, right: 1.42, up: 2.9 },
				materials: { default: 'obsidianStealth', back: 'violetNeon' },
				partIdentifier: `stealth-fin-${side}`,
				options: { shadeBias: 0.2 },
			})
		}

		// Wingtip stealth sensor needle
		const tipRight = side * 5.32
		const tipFront = 1.65 - recoilShift * 0.5
		builder.addCylinderAlongForward({
			backForward: -2.35 - recoilShift * 0.5,
			frontForward: tipFront,
			rightCenter: tipRight,
			upCenter: -0.02,
			backRadius: 0.18,
			frontRadius: 0.08,
			segments: 6,
			bodyMaterial: 'obsidianStealth',
			frontCapMaterial: 'violetNeon',
			partIdentifier: `stealth-needle-${side}`,
		})
		muzzles.push({
			position: { forward: tipFront + 0.06, right: tipRight, up: -0.02 },
			radius: 0.8,
		})

		const nozzleRight = side * 1.38
		builder.addCylinderAlongForward({
			backForward: -3.95,
			frontForward: -3.0,
			rightCenter: nozzleRight,
			upCenter: 0.72,
			backRadius: 0.44,
			frontRadius: 0.5,
			segments: 8,
			bodyMaterial: 'steel',
			backCapMaterial: 'violetNeon',
			partIdentifier: `stealth-nozzle-${side}`,
		})
		thrusters.push({
			position: { forward: -4.02, right: nozzleRight, up: 0.72 },
			plumeLength: 3.2,
			plumeRadius: 0.52,
			plumeColor: 'violet',
		})
	}

	return { builder, thrusters, muzzles }
}

// 06. THE PASSENGER LINER (Bard / Luxury) — Sleek curved lavender-pink luxury space yacht with panoramic cyan promenade windows, gold trim & graceful tail fin
function buildPassengerLinerMesh(
	recoilShift: number,
	includeVerticalFins: boolean,
): PixelShipMeshBundle {
	const builder = new IsometricMeshBuilder()
	const thrusters: ThrusterNozzleAnchor[] = []
	const muzzles: MuzzleGlowAnchor[] = []

	// Streamlined curved yacht fuselage (3 smoothly tapering hull segments)
	builder.addHexahedron({
		bottomBackLeft: { forward: -3.55, right: -1.45, up: -0.62 },
		bottomBackRight: { forward: -3.55, right: 1.45, up: -0.62 },
		bottomFrontRight: { forward: 2.2, right: 1.4, up: -0.58 },
		bottomFrontLeft: { forward: 2.2, right: -1.4, up: -0.58 },
		topBackLeft: { forward: -3.45, right: -1.25, up: 1.15 },
		topBackRight: { forward: -3.45, right: 1.25, up: 1.15 },
		topFrontRight: { forward: 2.1, right: 1.22, up: 1.05 },
		topFrontLeft: { forward: 2.1, right: -1.22, up: 1.05 },
		materials: { default: 'linerPearl', right: 'violetArmor', left: 'violetArmor' },
		partIdentifier: 'liner-mid-hull',
	})

	// Graceful tapered dolphin-style luxury bow with panoramic cyan nose bridge window & gold keel trim
	builder.addHexahedron({
		bottomBackLeft: { forward: 2.1, right: -1.4, up: -0.58 },
		bottomBackRight: { forward: 2.1, right: 1.4, up: -0.58 },
		bottomFrontRight: { forward: 5.45 - recoilShift * 0.2, right: 0.42, up: -0.36 },
		bottomFrontLeft: { forward: 5.45 - recoilShift * 0.2, right: -0.42, up: -0.36 },
		topBackLeft: { forward: 2.05, right: -1.22, up: 1.05 },
		topBackRight: { forward: 2.05, right: 1.22, up: 1.05 },
		topFrontRight: { forward: 5.15 - recoilShift * 0.2, right: 0.36, up: 0.14 },
		topFrontLeft: { forward: 5.15 - recoilShift * 0.2, right: -0.36, up: 0.14 },
		materials: { default: 'linerPearl', front: 'goldTrim' },
		partIdentifier: 'liner-bow',
	})

	// Panoramic wrap-around cyan bow observation window
	builder.addHexahedron({
		bottomBackLeft: { forward: 3.15, right: -0.98, up: 0.12 },
		bottomBackRight: { forward: 3.15, right: 0.98, up: 0.12 },
		bottomFrontRight: { forward: 4.55, right: 0.56, up: 0.02 },
		bottomFrontLeft: { forward: 4.55, right: -0.56, up: 0.02 },
		topBackLeft: { forward: 3.1, right: -0.92, up: 0.62 },
		topBackRight: { forward: 3.1, right: 0.92, up: 0.62 },
		topFrontRight: { forward: 4.45, right: 0.52, up: 0.32 },
		topFrontLeft: { forward: 4.45, right: -0.52, up: 0.32 },
		materials: 'cyanGlass',
		partIdentifier: 'liner-bow-window',
		options: { isDecal: true, shadeBias: 0.24 },
	})

	// Raised upper luxury promenade deck & curved glass sky-lounge
	builder.addHexahedron({
		bottomBackLeft: { forward: -2.45, right: -0.98, up: 1.05 },
		bottomBackRight: { forward: -2.45, right: 0.98, up: 1.05 },
		bottomFrontRight: { forward: 1.45, right: 0.88, up: 1.0 },
		bottomFrontLeft: { forward: 1.45, right: -0.88, up: 1.0 },
		topBackLeft: { forward: -2.15, right: -0.78, up: 1.82 },
		topBackRight: { forward: -2.15, right: 0.78, up: 1.82 },
		topFrontRight: { forward: 0.85, right: 0.7, up: 1.72 },
		topFrontLeft: { forward: 0.85, right: -0.7, up: 1.72 },
		materials: { default: 'linerPearl', front: 'cyanGlass', top: 'linerPearl' },
		partIdentifier: 'liner-upper-deck',
	})

	// Golden luxury racing stripes along bow & row of 7 individual glowing cyan promenade porthole windows on sides
	for (const side of [-1, 1] as const) {
		for (let windowIndex = 0; windowIndex < 7; windowIndex += 1) {
			const windowF = -1.65 + windowIndex * 0.58
			builder.addBox({
				minForward: windowF,
				maxForward: windowF + 0.36,
				minRight: side === 1 ? 1.18 : -1.48,
				maxRight: side === 1 ? 1.48 : -1.18,
				minUp: 0.24,
				maxUp: 0.62,
				materials: 'cyanGlow',
				partIdentifier: `liner-side-window-${side}-${windowIndex}`,
				options: { isDecal: true, isEmissive: true },
			})
		}

		builder.addBox({
			minForward: -1.4,
			maxForward: 3.85,
			minRight: side === 1 ? 1.15 : -1.46,
			maxRight: side === 1 ? 1.46 : -1.15,
			minUp: -0.32,
			maxUp: -0.12,
			materials: 'goldTrim',
			partIdentifier: `liner-keel-gold-${side}`,
			options: { isDecal: true },
		})

		builder.addBox({
			minForward: -1.2,
			maxForward: 3.4,
			minRight: side === 1 ? 0.55 : -0.85,
			maxRight: side === 1 ? 0.85 : -0.55,
			minUp: 0.92,
			maxUp: 1.08,
			materials: 'goldTrim',
			partIdentifier: `liner-gold-trim-${side}`,
			options: { isDecal: true },
		})

		// Swept graceful yacht wings with golden leading trim & upturned winglet tips
		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: -2.85, right: 1.32, up: -0.45 },
			bottomBackOuter: { forward: -3.25, right: 4.55, up: -0.25 },
			bottomFrontOuter: { forward: -1.95, right: 4.55, up: -0.2 },
			bottomFrontInner: { forward: 0.15, right: 1.32, up: -0.4 },
			topBackInner: { forward: -2.8, right: 1.32, up: 0.15 },
			topBackOuter: { forward: -3.2, right: 4.5, up: 0.08 },
			topFrontOuter: { forward: -2.0, right: 4.5, up: 0.08 },
			topFrontInner: { forward: 0.1, right: 1.32, up: 0.18 },
			materials: { default: 'linerPearl', front: 'goldTrim' },
			partIdentifier: `liner-wing-${side}`,
		})

		// Sleek upturned wingtip finlet
		builder.addMirroredHexahedron({
			side,
			bottomBackInner: { forward: -3.2, right: 4.35, up: -0.18 },
			bottomBackOuter: { forward: -3.2, right: 4.62, up: -0.18 },
			bottomFrontOuter: { forward: -1.95, right: 4.62, up: -0.14 },
			bottomFrontInner: { forward: -1.95, right: 4.35, up: -0.14 },
			topBackInner: { forward: -3.55, right: 4.55, up: 1.15 },
			topBackOuter: { forward: -3.55, right: 4.78, up: 1.15 },
			topFrontOuter: { forward: -2.65, right: 4.78, up: 1.05 },
			topFrontInner: { forward: -2.65, right: 4.55, up: 1.05 },
			materials: 'linerPearl',
			partIdentifier: `liner-winglet-${side}`,
		})

		// Twin golden-rimmed luxury turbojet pods tucked against the rear hull
		const podRight = side * 1.95
		builder.addCylinderAlongForward({
			backForward: -3.85,
			frontForward: -1.2,
			rightCenter: podRight,
			upCenter: 0.35,
			backRadius: 0.56,
			frontRadius: 0.52,
			segments: 10,
			bodyMaterial: 'linerPearl',
			frontCapMaterial: 'cyanGlow',
			backCapMaterial: 'darkRecess',
			partIdentifier: `liner-engine-pod-${side}`,
		})
		thrusters.push({
			position: { forward: -3.92, right: podRight, up: 0.35 },
			plumeLength: 2.6,
			plumeRadius: 0.52,
			plumeColor: 'gold',
		})

		if (includeVerticalFins) {
			builder.addMirroredHexahedron({
				side,
				bottomBackInner: { forward: -3.15, right: 0.72, up: 1.1 },
				bottomBackOuter: { forward: -3.15, right: 1.02, up: 1.1 },
				bottomFrontOuter: { forward: -1.0, right: 1.0, up: 1.08 },
				bottomFrontInner: { forward: -1.0, right: 0.74, up: 1.08 },
				topBackInner: { forward: -3.75, right: 0.78, up: 2.85 },
				topBackOuter: { forward: -3.75, right: 0.96, up: 2.85 },
				topFrontOuter: { forward: -2.65, right: 0.96, up: 2.65 },
				topFrontInner: { forward: -2.65, right: 0.8, up: 2.65 },
				materials: { default: 'linerPearl', front: 'goldTrim' },
				partIdentifier: `liner-tail-fin-${side}`,
				options: { shadeBias: 0.22 },
			})
		}
	}

	// Main central luxury cruise thruster
	builder.addCylinderAlongForward({
		backForward: -4.25,
		frontForward: -3.4,
		rightCenter: 0,
		upCenter: 0.45,
		backRadius: 0.62,
		frontRadius: 0.68,
		segments: 10,
		bodyMaterial: 'steel',
		backCapMaterial: 'cyanGlow',
		partIdentifier: 'liner-center-nozzle',
	})
	thrusters.push({
		position: { forward: -4.32, right: 0, up: 0.45 },
		plumeLength: 3.25,
		plumeRadius: 0.62,
		plumeColor: 'cyan',
	})

	return { builder, thrusters, muzzles }
}

// 07. THE SUPPORT FRIGATE (Cleric / Healer) — 16-segment circular armored halo ring, 4 medical hubs with side (+) crosses, dish + antennas + repair claw + bioluminescent dome!
function buildSupportFrigateRingMesh(): PixelShipMeshBundle {
	const builder = new IsometricMeshBuilder()
	const thrusters: ThrusterNozzleAnchor[] = []
	const muzzles: MuzzleGlowAnchor[] = []

	// Outer 16-segment smooth circular magenta armored medical halo ring!
	const ringSegments = 16
	const ringInner = 3.15
	const ringOuter = 4.6

	for (let index = 0; index < ringSegments; index += 1) {
		const angleA = (index / ringSegments) * Math.PI * 2
		const angleB = ((index + 1) / ringSegments) * Math.PI * 2
		const midAngle = (angleA + angleB) * 0.5
		const cosA = Math.cos(angleA)
		const sinA = Math.sin(angleA)
		const cosB = Math.cos(angleB)
		const sinB = Math.sin(angleB)
		const isMedicalHub = index % 4 === 1

		builder.addHexahedron({
			bottomBackLeft: {
				forward: cosA * ringInner,
				right: sinA * ringInner,
				up: -0.68,
			},
			bottomBackRight: {
				forward: cosB * ringInner,
				right: sinB * ringInner,
				up: -0.68,
			},
			bottomFrontRight: {
				forward: cosB * ringOuter,
				right: sinB * ringOuter,
				up: -0.68,
			},
			bottomFrontLeft: {
				forward: cosA * ringOuter,
				right: sinA * ringOuter,
				up: -0.68,
			},
			topBackLeft: {
				forward: cosA * ringInner,
				right: sinA * ringInner,
				up: isMedicalHub ? 0.82 : 0.48,
			},
			topBackRight: {
				forward: cosB * ringInner,
				right: sinB * ringInner,
				up: isMedicalHub ? 0.82 : 0.48,
			},
			topFrontRight: {
				forward: cosB * ringOuter,
				right: sinB * ringOuter,
				up: isMedicalHub ? 0.82 : 0.48,
			},
			topFrontLeft: {
				forward: cosA * ringOuter,
				right: sinA * ringOuter,
				up: isMedicalHub ? 0.82 : 0.48,
			},
			materials: {
				default: isMedicalHub ? 'coralEdge' : 'pinkHull',
				front: isMedicalHub ? 'pinkHull' : 'violetArmor',
			},
			partIdentifier: `support-ring-${index}`,
		})

		// Glowing cyan (+) medical cross cleanly cut onto the outer faces of the 4 medical hubs, or glowing status strip on arcs!
		const midRadius = (ringInner + ringOuter) * 0.5
		if (isMedicalHub) {
			const outerCenterF = Math.cos(midAngle) * (ringOuter + 0.03)
			const outerCenterR = Math.sin(midAngle) * (ringOuter + 0.03)
			const tanF = -Math.sin(midAngle)
			const tanR = Math.cos(midAngle)
			const normF = Math.cos(midAngle) * 0.05
			const normR = Math.sin(midAngle) * 0.05

			// Vertical bar of the (+) cross as a crisp thin quad on the outer hub face
			builder.addPolygon(
				[
					{ forward: outerCenterF + normF - tanF * 0.12, right: outerCenterR + normR - tanR * 0.12, up: -0.4 },
					{ forward: outerCenterF + normF + tanF * 0.12, right: outerCenterR + normR + tanR * 0.12, up: -0.4 },
					{ forward: outerCenterF + normF + tanF * 0.12, right: outerCenterR + normR + tanR * 0.12, up: 0.5 },
					{ forward: outerCenterF + normF - tanF * 0.12, right: outerCenterR + normR - tanR * 0.12, up: 0.5 },
				],
				'cyanGlow',
				`support-side-cross-v-${index}`,
				{ isDecal: true, isEmissive: true, forceDoubleSided: true },
			)
			// Horizontal bar of the (+) cross as a crisp thin quad on the outer hub face
			builder.addPolygon(
				[
					{ forward: outerCenterF + normF - tanF * 0.44, right: outerCenterR + normR - tanR * 0.44, up: -0.07 },
					{ forward: outerCenterF + normF + tanF * 0.44, right: outerCenterR + normR + tanR * 0.44, up: -0.07 },
					{ forward: outerCenterF + normF + tanF * 0.44, right: outerCenterR + normR + tanR * 0.44, up: 0.17 },
					{ forward: outerCenterF + normF - tanF * 0.44, right: outerCenterR + normR - tanR * 0.44, up: 0.17 },
				],
				'cyanGlow',
				`support-side-cross-h-${index}`,
				{ isDecal: true, isEmissive: true, forceDoubleSided: true },
			)
		} else if (index % 2 === 0) {
			const stripF = Math.cos(midAngle) * midRadius
			const stripR = Math.sin(midAngle) * midRadius
			builder.addBox({
				minForward: stripF - 0.18,
				maxForward: stripF + 0.18,
				minRight: stripR - 0.18,
				maxRight: stripR + 0.18,
				minUp: 0.45,
				maxUp: 0.54,
				materials: 'cyanGlow',
				partIdentifier: `support-arc-glow-${index}`,
				options: { isDecal: true, isEmissive: true },
			})
		}
	}

	// 4 sturdy steel radial spoke struts linking outer ring to central sanctuary hub
	for (let strutIndex = 0; strutIndex < 4; strutIndex += 1) {
		const angle = (strutIndex / 4) * Math.PI * 2 + Math.PI / 4
		const cosA = Math.cos(angle)
		const sinA = Math.sin(angle)
		const perpF = -sinA * 0.36
		const perpR = cosA * 0.36
		builder.addHexahedron({
			bottomBackLeft: {
				forward: cosA * 1.65 - perpF,
				right: sinA * 1.65 - perpR,
				up: -0.35,
			},
			bottomBackRight: {
				forward: cosA * 1.65 + perpF,
				right: sinA * 1.65 + perpR,
				up: -0.35,
			},
			bottomFrontRight: {
				forward: cosA * 3.3 + perpF,
				right: sinA * 3.3 + perpR,
				up: -0.35,
			},
			bottomFrontLeft: {
				forward: cosA * 3.3 - perpF,
				right: sinA * 3.3 - perpR,
				up: -0.35,
			},
			topBackLeft: {
				forward: cosA * 1.65 - perpF,
				right: sinA * 1.65 - perpR,
				up: 0.38,
			},
			topBackRight: {
				forward: cosA * 1.65 + perpF,
				right: sinA * 1.65 + perpR,
				up: 0.38,
			},
			topFrontRight: {
				forward: cosA * 3.3 + perpF,
				right: sinA * 3.3 + perpR,
				up: 0.38,
			},
			topFrontLeft: {
				forward: cosA * 3.3 - perpF,
				right: sinA * 3.3 - perpR,
				up: 0.38,
			},
			materials: 'steel',
			partIdentifier: `support-strut-${strutIndex}`,
		})
	}

	// Central magenta collar + HUGE 12-segment bioluminescent cyan-violet glass sanctuary dome + top magenta oculus ring!
	const hubRadius = 2.15
	const domeMidRadius = 1.62
	const domeTopRadius = 0.85
	const domePeak: Vector3D = { forward: 0, right: 0, up: 2.25 }
	const baseRing: Vector3D[] = []
	const midRing: Vector3D[] = []
	const topRing: Vector3D[] = []

	for (let index = 0; index < 12; index += 1) {
		const angle = (index / 12) * Math.PI * 2
		baseRing.push({
			forward: Math.cos(angle) * hubRadius,
			right: Math.sin(angle) * hubRadius,
			up: 0.32,
		})
		midRing.push({
			forward: Math.cos(angle) * domeMidRadius,
			right: Math.sin(angle) * domeMidRadius,
			up: 1.38,
		})
		topRing.push({
			forward: Math.cos(angle) * domeTopRadius,
			right: Math.sin(angle) * domeTopRadius,
			up: 2.02,
		})
	}
	for (let index = 0; index < 12; index += 1) {
		const nextIndex = (index + 1) % 12
		builder.addPolygon(
			[baseRing[index], baseRing[nextIndex], midRing[nextIndex], midRing[index]],
			index % 3 === 0 ? 'violetNeon' : 'cyanGlass',
			'support-dome-lower',
			{ shadeBias: 0.22 },
		)
		builder.addPolygon(
			[midRing[index], midRing[nextIndex], topRing[nextIndex], topRing[index]],
			index % 3 === 0 ? 'cyanGlow' : 'cyanGlass',
			'support-dome-upper',
			{ shadeBias: 0.3 },
		)
		builder.addPolygon(
			[topRing[index], topRing[nextIndex], domePeak],
			'pinkHull',
			'support-dome-oculus',
			{ shadeBias: 0.25 },
		)
	}
	// Glowing cyan oculus center lens
	builder.addBox({
		minForward: -0.45,
		maxForward: 0.45,
		minRight: -0.45,
		maxRight: 0.45,
		minUp: 2.05,
		maxUp: 2.32,
		materials: 'cyanGlow',
		partIdentifier: 'support-oculus-lens',
		options: { isDecal: true, isEmissive: true },
	})

	// 4 Iconic Support Frigate hub attachments from reference art:
	// 1) Twin red-tipped comms antennas on aft-right hub
	builder.addBox({
		minForward: -3.1,
		maxForward: -2.4,
		minRight: 2.4,
		maxRight: 3.1,
		minUp: 0.78,
		maxUp: 1.15,
		materials: 'steel',
		partIdentifier: 'support-antenna-base',
	})
	builder.addBox({
		minForward: -2.9,
		maxForward: -2.65,
		minRight: 2.55,
		maxRight: 2.8,
		minUp: 1.12,
		maxUp: 2.65,
		materials: { default: 'steel', top: 'orangeMuzzle' },
		partIdentifier: 'support-antenna-tall',
	})
	builder.addBox({
		minForward: -2.65,
		maxForward: -2.45,
		minRight: 2.85,
		maxRight: 3.05,
		minUp: 1.12,
		maxUp: 2.1,
		materials: { default: 'steel', top: 'orangeMuzzle' },
		partIdentifier: 'support-antenna-short',
	})

	// 2) Parabolic satellite dish on aft-left hub
	builder.addBox({
		minForward: -3.1,
		maxForward: -2.55,
		minRight: -3.1,
		maxRight: -2.55,
		minUp: 0.78,
		maxUp: 1.45,
		materials: 'steel',
		partIdentifier: 'support-dish-mast',
	})
	builder.addHexahedron({
		bottomBackLeft: { forward: -3.45, right: -3.35, up: 1.25 },
		bottomBackRight: { forward: -2.35, right: -2.25, up: 1.25 },
		bottomFrontRight: { forward: -2.2, right: -2.4, up: 1.5 },
		bottomFrontLeft: { forward: -3.3, right: -3.5, up: 1.5 },
		topBackLeft: { forward: -3.45, right: -3.35, up: 2.25 },
		topBackRight: { forward: -2.35, right: -2.25, up: 2.25 },
		topFrontRight: { forward: -2.2, right: -2.4, up: 2.5 },
		topFrontLeft: { forward: -3.3, right: -3.5, up: 2.5 },
		materials: { default: 'steel', front: 'canopyFrame' },
		partIdentifier: 'support-dish-plate',
	})

	// 3) Articulated robotic repair claw arm on front-right hub
	builder.addBox({
		minForward: 2.45,
		maxForward: 3.05,
		minRight: 2.45,
		maxRight: 3.05,
		minUp: 0.78,
		maxUp: 1.75,
		materials: 'steel',
		partIdentifier: 'support-claw-arm',
	})
	builder.addBox({
		minForward: 2.2,
		maxForward: 2.65,
		minRight: 1.95,
		maxRight: 2.75,
		minUp: 1.62,
		maxUp: 2.02,
		materials: 'canopyFrame',
		partIdentifier: 'support-claw-pincer',
	})

	// 4) Compact repair emitter arm on front-left hub
	builder.addBox({
		minForward: 2.5,
		maxForward: 3.0,
		minRight: -3.0,
		maxRight: -2.5,
		minUp: 0.78,
		maxUp: 1.65,
		materials: { default: 'steel', top: 'cyanGlow' },
		partIdentifier: 'support-repair-emitter',
	})

	// 4 glowing cyan shield emitter orbs around the cardinal outer rim
	for (const nodeAngle of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
		const nodeForward = Math.cos(nodeAngle) * (ringOuter + 0.16)
		const nodeRight = Math.sin(nodeAngle) * (ringOuter + 0.16)
		builder.addBox({
			minForward: nodeForward - 0.36,
			maxForward: nodeForward + 0.36,
			minRight: nodeRight - 0.36,
			maxRight: nodeRight + 0.36,
			minUp: -0.32,
			maxUp: 0.38,
			materials: 'cyanGlow',
			partIdentifier: `support-node-${nodeAngle}`,
			options: { isEmissive: true },
		})
	}

	// Subtle omnidirectional aft cyan thruster pulse
	thrusters.push({
		position: { forward: -4.75, right: 0, up: 0.05 },
		plumeLength: 1.85,
		plumeRadius: 0.45,
		plumeColor: 'cyan',
	})

	return { builder, thrusters, muzzles }
}

function addArchedCanopy(
	builder: IsometricMeshBuilder,
	{
		backForward,
		midForward,
		frontForward,
		halfWidth,
		baseUp,
		peakUp,
	}: {
		backForward: number
		midForward: number
		frontForward: number
		halfWidth: number
		baseUp: number
		peakUp: number
	},
): void {
	builder.addHexahedron({
		bottomBackLeft: { forward: backForward, right: -halfWidth, up: baseUp },
		bottomBackRight: { forward: backForward, right: halfWidth, up: baseUp },
		bottomFrontRight: {
			forward: midForward,
			right: halfWidth * 0.88,
			up: baseUp - 0.06,
		},
		bottomFrontLeft: {
			forward: midForward,
			right: -halfWidth * 0.88,
			up: baseUp - 0.06,
		},
		topBackLeft: {
			forward: backForward + 0.24,
			right: -halfWidth * 0.56,
			up: peakUp,
		},
		topBackRight: {
			forward: backForward + 0.24,
			right: halfWidth * 0.56,
			up: peakUp,
		},
		topFrontRight: {
			forward: midForward - 0.12,
			right: halfWidth * 0.48,
			up: peakUp - 0.08,
		},
		topFrontLeft: {
			forward: midForward - 0.12,
			right: -halfWidth * 0.48,
			up: peakUp - 0.08,
		},
		materials: 'cyanGlass',
		partIdentifier: 'canopy-main',
		options: { shadeBias: 0.14 },
	})

	builder.addHexahedron({
		bottomBackLeft: {
			forward: midForward - 0.02,
			right: -halfWidth * 0.88,
			up: baseUp - 0.06,
		},
		bottomBackRight: {
			forward: midForward - 0.02,
			right: halfWidth * 0.88,
			up: baseUp - 0.06,
		},
		bottomFrontRight: {
			forward: frontForward,
			right: halfWidth * 0.42,
			up: baseUp - 0.16,
		},
		bottomFrontLeft: {
			forward: frontForward,
			right: -halfWidth * 0.42,
			up: baseUp - 0.16,
		},
		topBackLeft: {
			forward: midForward - 0.12,
			right: -halfWidth * 0.48,
			up: peakUp - 0.08,
		},
		topBackRight: {
			forward: midForward - 0.12,
			right: halfWidth * 0.48,
			up: peakUp - 0.08,
		},
		topFrontRight: {
			forward: frontForward - 0.18,
			right: halfWidth * 0.28,
			up: baseUp + 0.04,
		},
		topFrontLeft: {
			forward: frontForward - 0.18,
			right: -halfWidth * 0.28,
			up: baseUp + 0.04,
		},
		materials: 'cyanGlass',
		partIdentifier: 'canopy-windshield',
		options: { shadeBias: 0.24 },
	})

	builder.addPolygon(
		[
			{
				forward: midForward + 0.06,
				right: -halfWidth * 0.42,
				up: peakUp - 0.18,
			},
			{
				forward: frontForward - 0.36,
				right: -halfWidth * 0.24,
				up: baseUp + 0.24,
			},
			{
				forward: frontForward - 0.5,
				right: -halfWidth * 0.04,
				up: baseUp + 0.3,
			},
			{
				forward: midForward - 0.04,
				right: -halfWidth * 0.14,
				up: peakUp - 0.12,
			},
		],
		'cyanGlow',
		'canopy-glint',
		{ isDecal: true, skipOutline: true },
	)
}
