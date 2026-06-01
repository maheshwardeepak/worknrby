import type { ReactNode } from 'react'
import type { CategoryOption, SkillOption } from './profileTypes'
import { chipTag, chipTagSelected, inputClass, labelClass } from './profileStyles'

type CategorySkillsPickerProps = {
  categories: CategoryOption[]
  categoriesLoading: boolean
  categoriesError: string
  selectedCategoryId: string
  onCategoryChange: (categoryId: string) => void
  availableSkills: SkillOption[]
  skillsLoading: boolean
  selectedSkillIds: string[]
  selectedSkillNames: SkillOption[]
  onToggleSkill: (skillId: string) => void
  renderSelectedChip?: (skill: SkillOption) => ReactNode
  renderCategoryChip?: (skill: SkillOption) => ReactNode
}

export function CategorySkillsPicker({
  categories,
  categoriesLoading,
  categoriesError,
  selectedCategoryId,
  onCategoryChange,
  availableSkills,
  skillsLoading,
  selectedSkillIds,
  selectedSkillNames,
  onToggleSkill,
  renderSelectedChip,
  renderCategoryChip,
}: CategorySkillsPickerProps) {
  const skillsInCategory = availableSkills.filter((skill) => !selectedSkillIds.includes(skill.id))

  return (
    <div className="space-y-4">
      {selectedSkillNames.length > 0 ? (
        <div>
          <p className={labelClass}>Selected ({selectedSkillIds.length})</p>
          <div className="flex flex-wrap gap-2">
            {selectedSkillNames.map((skill) =>
              renderSelectedChip ? (
                <span key={skill.id}>{renderSelectedChip(skill)}</span>
              ) : (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => onToggleSkill(skill.id)}
                  className={`${chipTagSelected} hover:bg-gray-300 transition`}
                >
                  {skill.name} ×
                </button>
              ),
            )}
          </div>
        </div>
      ) : null}

      <div>
        <label htmlFor="skill-category" className={labelClass}>
          Add by category
        </label>
        {categoriesLoading ? (
          <p className="text-sm text-gray-500 py-2">Loading categories…</p>
        ) : categoriesError ? (
          <p className="text-sm text-red-600 py-2">{categoriesError}</p>
        ) : categories.length === 0 ? (
          <p className="text-sm text-amber-800 py-2">No categories available. Try refreshing the page.</p>
        ) : (
          <select
            id="skill-category"
            value={selectedCategoryId}
            onChange={(e) => onCategoryChange(e.target.value)}
            className={inputClass}
          >
            <option value="">Choose a category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {selectedCategoryId ? (
        <div>
          <p className={labelClass}>Skills in category (min 2 total)</p>
          {skillsLoading ? (
            <p className="text-sm text-gray-500">Loading skills…</p>
          ) : availableSkills.length === 0 ? (
            <p className="text-sm text-gray-500">No skills in this category.</p>
          ) : skillsInCategory.length === 0 ? (
            <p className="text-sm text-gray-500">All skills from this category are already selected.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {skillsInCategory.map((skill) =>
                renderCategoryChip ? (
                  <span key={skill.id}>{renderCategoryChip(skill)}</span>
                ) : (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => onToggleSkill(skill.id)}
                    className={`${chipTag} cursor-pointer`}
                  >
                    {skill.name}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
