import type { MuniProps } from './municipios'
import type { Level } from '../types'

export interface RotationStep {
  n: number
  when: string
  title: string
  crops: string[]
  text: string
  icon: string
}

/**
 * Secuencia de siembras recomendada según el nivel de presión por quemas del municipio.
 * La lógica es la del procesamiento de datos del proyecto (backend/preparar_datos.py).
 * Es una guía orientativa: valida con un técnico agrónomo.
 */
export function rotationFor(p: MuniProps): RotationStep[] {
  if (p.riesgo.startsWith('CR')) {
    return [
      {
        n: 1,
        when: '1ra siembra',
        title: 'Recuperar la fertilidad de la tierra',
        crops: ['Mucuna ceniza', 'Crotalaria'],
        text: 'Abonos verdes: sus raíces atrapan nitrógeno del aire y devuelven vida al suelo quemado sin gastar en químicos.',
        icon: 'sprout',
      },
      {
        n: 2,
        when: '2da siembra',
        title: 'Crear un colchón protector sin quemar',
        crops: ['Sorgo forrajero', 'Pasto Brachiaria'],
        text: 'Producen abundante hoja y tallo que, al cortarse sin quemar, protegen el suelo del sol fuerte y evitan que se endurezca.',
        icon: 'layers',
      },
      {
        n: 3,
        when: '3ra siembra',
        title: 'Volver al cultivo comercial',
        crops: ['Soya', 'Maíz'],
        text: 'Con la tierra ya recuperada y húmeda, se siembra directo sobre la cobertura anterior para lograr mejor cosecha.',
        icon: 'wheat',
      },
    ]
  }
  if (p.riesgo.startsWith('MOD')) {
    const seco = p.precip < 1000 || p.humedad < 50
    return seco
      ? [
          {
            n: 1,
            when: '1ra siembra',
            title: 'Cultivos que toleran la falta de agua',
            crops: ['Sorgo granífero', 'Girasol'],
            text: 'Aguantan mejor el déficit hídrico que detecta la NASA en esta zona y dejan rastrojo que cuida el suelo.',
            icon: 'sun',
          },
          {
            n: 2,
            when: '2da siembra',
            title: 'Cultivo de renta con manejo de rastrojo',
            crops: ['Fréjol caupí', 'Soya de ciclo corto'],
            text: 'Se siembra sobre el rastrojo anterior para conservar humedad y mantener el equilibrio de nutrientes.',
            icon: 'wheat',
          },
        ]
      : [
          {
            n: 1,
            when: '1ra siembra',
            title: 'Alternar gramínea con soya',
            crops: ['Maíz', 'Sorgo'],
            text: 'La rotación gramínea y leguminosa devuelve nutrientes y reduce plagas.',
            icon: 'wheat',
          },
          {
            n: 2,
            when: '2da siembra',
            title: 'Cobertura de invierno',
            crops: ['Avena negra', 'Nabo forrajero'],
            text: 'Protegen el suelo en la época seca y mejoran la estructura antes de volver a sembrar.',
            icon: 'layers',
          },
        ]
  }
  return [
    {
      n: 1,
      when: '1ra siembra',
      title: 'Cultivo principal según el agua de la zona',
      crops: ['Soya', 'Arroz'],
      text: 'Poca presión por quemas: mantén la rotación diversificada y la cobertura vegetal.',
      icon: 'wheat',
    },
    {
      n: 2,
      when: '2da siembra',
      title: 'Rotar para mantener nutrientes',
      crops: ['Maíz', 'Girasol'],
      text: 'En siembra directa, para sostener el balance de nutrientes del suelo.',
      icon: 'sprout',
    },
  ]
}

export interface CropAdvice {
  level: Level
  title: string
  crops: string[]
  text: string
}

/** Qué conviene cultivar hoy según el agua en las raíces y el calor máximo (datos NASA POWER). */
export function cropAdvice(soilPct: number | null, tmax: number | null, annualRain: number): CropAdvice {
  if (tmax !== null && tmax >= 38) {
    return {
      level: 'red',
      title: 'Evita sembrar en pleno calor',
      crops: ['Sorgo', 'Girasol'],
      text: `Con ${tmax.toFixed(0)} °C las plantas sufren estrés. Si debes sembrar, elige cultivos tolerantes y espera días más frescos.`,
    }
  }
  if (soilPct !== null && soilPct < 55) {
    return {
      level: soilPct < 40 ? 'red' : 'yellow',
      title: 'Agua justa: prefiere cultivos tolerantes',
      crops: ['Sorgo', 'Girasol', 'Fréjol caupí'],
      text: `Hay ${soilPct.toFixed(0)} % de agua en las raíces y se necesita más de 55 % para sembrar seguro soya o maíz. Espera lluvias o elige cultivos de menor demanda.`,
    }
  }
  return {
    level: 'green',
    title: 'Condiciones para sembrar con seguridad',
    crops: annualRain >= 1000 ? ['Soya', 'Maíz', 'Arroz'] : ['Soya', 'Maíz'],
    text: 'Hay agua suficiente en las raíces y el calor está bajo el límite de estrés.',
  }
}

export interface SatCard {
  id: 'fuego' | 'suelo' | 'calor' | 'agua'
  icon: string
  title: string
  source: string
  value: string
  level: Level
  text: string
}

/** Las cuatro lecturas de los satélites para una ubicación (municipio + coordenada exacta). */
export function satCards(p: MuniProps, tmax: number | null, soilPct: number | null): SatCard[] {
  const t = tmax ?? p.tmax
  const w = soilPct ?? p.humedad
  return [
    {
      id: 'fuego',
      icon: 'fire',
      title: 'Quemas en la zona',
      source: 'NASA FIRMS + MapBiomas Col. 4',
      value: `${p.focos.toLocaleString('es-BO')} focos`,
      level: p.focos >= 150 ? 'red' : p.focos >= 30 ? 'yellow' : 'green',
      text: 'Incendios detectados en cultivos del municipio (2025).',
    },
    {
      id: 'suelo',
      icon: 'sprout',
      title: 'Salud de la tierra',
      source: 'Índice de carbono orgánico y fuego',
      value: `${p.salud} / 100`,
      level: p.salud < 50 ? 'red' : p.salud < 70 ? 'yellow' : 'green',
      text: 'Fertilidad superficial estimada. Menos de 50 indica suelo agotado.',
    },
    {
      id: 'calor',
      icon: 'sun',
      title: 'Calor máximo',
      source: tmax !== null ? 'NASA POWER · T2M_MAX (hoy)' : 'NASA POWER · T2M_MAX (promedio anual)',
      value: `${t.toFixed(1)} °C`,
      level: t >= 38 ? 'red' : t >= 35 ? 'yellow' : 'green',
      text: 'Si pasa de 38 °C, las plantas sufren estrés y la parcela se seca rápido.',
    },
    {
      id: 'agua',
      icon: 'drop',
      title: 'Agua en las raíces',
      source: soilPct !== null ? 'NASA POWER · GWETROOT (reciente)' : 'NASA POWER · GWETROOT (promedio anual)',
      value: `${w.toFixed(1)} %`,
      level: w < 40 ? 'red' : w < 55 ? 'yellow' : 'green',
      text: 'Humedad en la zona de las raíces. Se necesita más de 55 % para sembrar seguro.',
    },
  ]
}
