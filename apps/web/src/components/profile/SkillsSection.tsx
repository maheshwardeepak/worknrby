import { AnimatePresence, motion } from 'framer-motion'
import { CategorySkillsPicker } from './CategorySkillsPicker'
import { chipVariants } from './profileMotion'
import { skillEmoji } from './skillEmoji'
import { chipTag, chipTagSelected } from './profileStyles'
import type { CategoryOption, SkillOption } from './profileTypes'

export type SkillWithName = { id: string; name: string }

export type SkillsSectionProps = {
  isEditing: boolean
  selectedSkills: SkillWithName[]
  selectedSkillIds: string[]
  categories: CategoryOption[]
  categoriesLoading: boolean
  categoriesError: string
  selectedCategoryId: string
  onCategoryChange: (id: string) => void
  availableSkills: SkillOption[]
  skillsLoading: boolean
  onToggleSkill: (skillId: string) => void
}

export function SkillChip({
  name,
  selected,
  onClick,
  layoutId,
}: {
  name: string
  selected?: boolean
  onClick?: () => void
  layoutId?: string
}) {
  const emoji = skillEmoji(name)
  const className = selected ? chipTagSelected : chipTag
  const inner = (
    <>
      <span aria-hidden>{emoji}</span>
      {name}
      {selected ? <span className="ml-0.5 opacity-60">×</span> : null}
    </>
  )

  if (onClick) {
    return (
      <motion.button
        type="button"
        layoutId={layoutId}
        onClick={onClick}
        className={`${className} cursor-pointer`}
        variants={chipVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        whileHover={{ scale: 1.04, y: -1 }}
        whileTap={{ scale: 0.96 }}
        layout
      >
        {inner}
      </motion.button>
    )
  }

  return (
    <motion.span
      layoutId={layoutId}
      className={className}
      variants={chipVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      whileHover={{ scale: 1.03 }}
      layout
    >
      {inner}
    </motion.span>
  )
}

export function SkillsSection({
  isEditing,
  selectedSkills,
  selectedSkillIds,
  categories,
  categoriesLoading,
  categoriesError,
  selectedCategoryId,
  onCategoryChange,
  availableSkills,
  skillsLoading,
  onToggleSkill,
}: SkillsSectionProps) {
  if (!isEditing) {
    if (selectedSkills.length === 0) {
      return <p className="text-sm text-[rgba(55,53,47,0.55)]">No skills added yet.</p>
    }
    return (
      <motion.div className="flex flex-wrap gap-2" layout>
        <AnimatePresence mode="popLayout">
          {selectedSkills.map((s) => (
            <SkillChip key={s.id} name={s.name} layoutId={`skill-${s.id}`} />
          ))}
        </AnimatePresence>
      </motion.div>
    )
  }

  return (
    <CategorySkillsPicker
      categories={categories}
      categoriesLoading={categoriesLoading}
      categoriesError={categoriesError}
      selectedCategoryId={selectedCategoryId}
      onCategoryChange={onCategoryChange}
      availableSkills={availableSkills}
      skillsLoading={skillsLoading}
      selectedSkillIds={selectedSkillIds}
      selectedSkillNames={selectedSkills}
      onToggleSkill={onToggleSkill}
      renderSelectedChip={(skill) => (
        <SkillChip
          name={skill.name}
          selected
          layoutId={`skill-${skill.id}`}
          onClick={() => onToggleSkill(skill.id)}
        />
      )}
      renderCategoryChip={(skill) => (
        <SkillChip name={skill.name} onClick={() => onToggleSkill(skill.id)} />
      )}
    />
  )
}
