import React from 'react';
import Button from '@material-ui/core/Button'

const SaveJsonButton = ({data, getData}) => {
  const handleSaveJson = () => {
    // 2. Converte para string JSON
    const jsonString = JSON.stringify(getData ? getData() : data, null, 2); // com indentação

    // 3. Cria um blob com o conteúdo JSON
    const blob = new Blob([jsonString], { type: 'application/json' });

    // 4. Cria um link temporário para download
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dados.json';

    // 5. Aciona o download
    link.click();

    // 6. Libera o recurso do link
    URL.revokeObjectURL(url);
  };

  return (
    <Button onClick={handleSaveJson}>
      Salvar JSON
    </Button>
  );
};

export default SaveJsonButton;