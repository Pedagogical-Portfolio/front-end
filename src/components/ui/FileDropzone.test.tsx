import { useState } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FileDropzone } from './FileDropzone'

function makeFile(name: string) {
  return new File(['dummy'], name)
}

function renderDropzone() {
  const onFileSelect = vi.fn()
  function Wrapper() {
    const [file, setFile] = useState<File | null>(null)
    return (
      <FileDropzone
        id="planilha"
        label="Planilha (.xlsx)"
        accept=".xlsx"
        file={file}
        onFileSelect={(selected) => {
          setFile(selected)
          onFileSelect(selected)
        }}
      />
    )
  }
  render(<Wrapper />)
  const dropArea = screen.getByText(/Arraste o arquivo/).closest('label') as HTMLElement
  return { onFileSelect, dropArea }
}

describe('FileDropzone', () => {
  it('accepts a file chosen through the file dialog', async () => {
    const { onFileSelect } = renderDropzone()
    const file = makeFile('alunos.xlsx')

    await userEvent.upload(screen.getByLabelText('Planilha (.xlsx)'), file)

    expect(onFileSelect).toHaveBeenCalledWith(file)
    expect(screen.getByText('alunos.xlsx')).toBeInTheDocument()
  })

  it('accepts a dropped file, ignoring extension case', () => {
    const { onFileSelect, dropArea } = renderDropzone()
    const file = makeFile('ALUNOS.XLSX')

    fireEvent.drop(dropArea, { dataTransfer: { files: [file] } })

    expect(onFileSelect).toHaveBeenCalledWith(file)
  })

  it('refuses a dropped file of another type, explaining why', () => {
    const { onFileSelect, dropArea } = renderDropzone()

    fireEvent.drop(dropArea, { dataTransfer: { files: [makeFile('foto.png')] } })

    expect(onFileSelect).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('foto.png')
  })

  it('clears the refusal once an accepted file arrives', () => {
    const { dropArea } = renderDropzone()

    fireEvent.drop(dropArea, { dataTransfer: { files: [makeFile('foto.png')] } })
    fireEvent.drop(dropArea, { dataTransfer: { files: [makeFile('alunos.xlsx')] } })

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('highlights the area while a file is dragged over it', () => {
    const { dropArea } = renderDropzone()

    fireEvent.dragOver(dropArea)
    expect(dropArea).toHaveClass('border-chalkboard', 'bg-chalkboard-bg')

    fireEvent.dragLeave(dropArea)
    expect(dropArea).not.toHaveClass('bg-chalkboard-bg')
  })

  it('lets the same corrected file be chosen twice in a row', async () => {
    const { onFileSelect } = renderDropzone()
    const input = screen.getByLabelText('Planilha (.xlsx)')
    const file = makeFile('alunos.xlsx')

    await userEvent.upload(input, file)
    await userEvent.upload(input, file)

    expect(onFileSelect).toHaveBeenCalledTimes(2)
  })
})
