/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { GRID_SIZE, SHAPES, RARE_SHAPES, COLORS, Block } from './constants';
import { RotateCcw, Trash2, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const generateBlock = (): Block => {
  const isRare = Math.random() < 0.05;
  const shapeList = isRare ? RARE_SHAPES : SHAPES;
  const shape = shapeList[Math.floor(Math.random() * shapeList.length)];
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  return { shape, color, id: Math.random().toString(36).substring(7), isBonus: isRare };
};

export default function App() {
  const [grid, setGrid] = useState<(string | null)[][]>(Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null)));
  const [availableBlocks, setAvailableBlocks] = useState<(Block | null)[]>([null, null, null]);
  const [heldBlock, setHeldBlock] = useState<Block | null>(null);
  const [selectedBlockIndex, setSelectedBlockIndex] = useState<number | 'held' | null>(null);
  const [draggedBlockIndex, setDraggedBlockIndex] = useState<number | 'held' | null>(null);
  const [score, setScore] = useState(0);
  const [rotatesAvailable, setRotatesAvailable] = useState(0);
  const [unlockedRotations, setUnlockedRotations] = useState<string[]>([]);
  const [scorePopups, setScorePopups] = useState<{id: number, score: number}[]>([]);
  const [clearingCells, setClearingCells] = useState<{r: number, c: number}[]>([]);
  const [gameOver, setGameOver] = useState(false);
  const [hoverPos, setHoverPos] = useState<{r: number, c: number} | null>(null);
  const [touchDragState, setTouchDragState] = useState<{
    block: Block;
    index: number | 'held';
    x: number;
    y: number;
  } | null>(null);
  const popupIdCounter = useRef(0);

  useEffect(() => {
    setAvailableBlocks([generateBlock(), generateBlock(), generateBlock()]);
  }, []);

  const canPlace = (block: Block, row: number, col: number, currentGrid: (string | null)[][]) => {
    for (let r = 0; r < block.shape.length; r++) {
      for (let c = 0; c < block.shape[r].length; c++) {
        if (block.shape[r][c]) {
          if (row + r >= GRID_SIZE || col + c >= GRID_SIZE || currentGrid[row + r][col + c] !== null) {
            return false;
          }
        }
      }
    }
    return true;
  };

  const isPlayable = (block: Block | null) => {
    if (!block) return false;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (canPlace(block, r, c, grid)) {
          return true;
        }
      }
    }
    return false;
  };

  useEffect(() => {
    if (availableBlocks.every(b => b === null)) return;

    let canPlay = false;
    let hasUnplayableBonus = false;
    const blocksToCheck = [...availableBlocks.filter(b => b !== null), heldBlock].filter(Boolean) as Block[];
    
    if (blocksToCheck.length === 0) return;

    for (const block of blocksToCheck) {
      let blockPlayable = false;
      if (isPlayable(block)) {
        blockPlayable = true;
      } else if (unlockedRotations.includes(block.id) || rotatesAvailable > 0) {
        let rotatedShape = block.shape;
        for (let i = 0; i < 3; i++) {
          rotatedShape = rotatedShape[0].map((_, idx) => rotatedShape.map(row => row[idx]).reverse());
          if (isPlayable({ ...block, shape: rotatedShape })) {
            blockPlayable = true;
            break;
          }
        }
      }

      if (blockPlayable) {
        canPlay = true;
        break;
      } else if (block.isBonus) {
        hasUnplayableBonus = true;
      }
    }

    if (!canPlay && !hasUnplayableBonus) {
      setGameOver(true);
    }
  }, [grid, availableBlocks, heldBlock, rotatesAvailable, unlockedRotations]);

  const placeBlock = (row: number, col: number, overrideIndex?: number | 'held') => {
    const indexToUse = overrideIndex !== undefined ? overrideIndex : selectedBlockIndex;
    if (indexToUse === null) return;
    
    const block = indexToUse === 'held' ? heldBlock : availableBlocks[indexToUse];
    if (!block) return;

    if (canPlace(block, row, col, grid)) {
      const newGrid = grid.map(r => [...r]);
      for (let r = 0; r < block.shape.length; r++) {
        for (let c = 0; c < block.shape[r].length; c++) {
          if (block.shape[r][c]) {
            newGrid[row + r][col + c] = block.color;
          }
        }
      }

      let rowsToClear: number[] = [];
      let colsToClear: number[] = [];

      for (let r = 0; r < GRID_SIZE; r++) {
        if (newGrid[r].every(cell => cell !== null)) {
          rowsToClear.push(r);
        }
      }
      for (let c = 0; c < GRID_SIZE; c++) {
        let full = true;
        for (let r = 0; r < GRID_SIZE; r++) {
          if (newGrid[r][c] === null) {
            full = false;
            break;
          }
        }
        if (full) colsToClear.push(c);
      }

      rowsToClear.forEach(r => {
        for (let c = 0; c < GRID_SIZE; c++) newGrid[r][c] = null;
      });
      colsToClear.forEach(c => {
        for (let r = 0; r < GRID_SIZE; r++) newGrid[r][c] = null;
      });

      const blocksCleared = (rowsToClear.length * GRID_SIZE) + (colsToClear.length * GRID_SIZE) - (rowsToClear.length * colsToClear.length);
      const blockScore = block.shape.flat().filter(x => x).length;
      const bonusMultiplier = block.isBonus ? 5 : 1;
      const totalScoreGained = (blockScore * bonusMultiplier) + blocksCleared * 10;
      
      if (totalScoreGained > 0) {
        const id = popupIdCounter.current++;
        setScorePopups(prev => [...prev, { id, score: totalScoreGained }]);
        setTimeout(() => {
          setScorePopups(prev => prev.filter(p => p.id !== id));
        }, 1000);
      }

      if (blocksCleared > 0) {
        const clearing: {r: number, c: number}[] = [];
        rowsToClear.forEach(r => {
          for (let c = 0; c < GRID_SIZE; c++) clearing.push({r, c});
        });
        colsToClear.forEach(c => {
          for (let r = 0; r < GRID_SIZE; r++) clearing.push({r, c});
        });
        setClearingCells(clearing);
        setTimeout(() => setClearingCells([]), 300);
      }

      setScore(s => {
        const newScore = s + totalScoreGained;
        const earned = Math.floor(newScore / 800) - Math.floor(s / 800);
        if (earned > 0) {
          setRotatesAvailable(r => Math.min(5, r + earned));
        }
        return newScore;
      });
      setGrid(newGrid);
      setUnlockedRotations(prev => prev.filter(id => id !== block.id));

      if (indexToUse === 'held') {
        setHeldBlock(null);
      } else {
        const newAvailable = [...availableBlocks];
        newAvailable[indexToUse] = null;
        if (newAvailable.every(b => b === null)) {
          setAvailableBlocks([generateBlock(), generateBlock(), generateBlock()]);
        } else {
          setAvailableBlocks(newAvailable);
        }
      }
      if (selectedBlockIndex === indexToUse) {
        setSelectedBlockIndex(null);
      }
      setHoverPos(null);
    }
  };

  const handleSetAsideClick = (e?: React.SyntheticEvent) => {
    if (e) e.preventDefault();
    const activeIndex = draggedBlockIndex !== null ? draggedBlockIndex : selectedBlockIndex;
    if (activeIndex !== null && activeIndex !== 'held') {
      const blockToHold = availableBlocks[activeIndex];
      if (blockToHold) {
        const newAvailable = [...availableBlocks];
        newAvailable[activeIndex] = heldBlock;
        setHeldBlock(blockToHold);
        
        if (newAvailable.every(b => b === null)) {
          setAvailableBlocks([generateBlock(), generateBlock(), generateBlock()]);
        } else {
          setAvailableBlocks(newAvailable);
        }
        setSelectedBlockIndex(null);
        setDraggedBlockIndex(null);
        setHoverPos(null);
      }
    } else if (heldBlock && activeIndex === null) {
      setSelectedBlockIndex('held');
    } else if (activeIndex === 'held') {
      setSelectedBlockIndex(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, index: number | 'held', block: Block) => {
    setDraggedBlockIndex(index);
    
    // Create a custom drag image to center it
    const dragIcon = document.createElement('div');
    dragIcon.style.position = 'absolute';
    dragIcon.style.top = '-1000px';
    
    const blockContainer = document.createElement('div');
    blockContainer.style.display = 'flex';
    blockContainer.style.flexDirection = 'column';
    blockContainer.style.gap = '2px';
    
    block.shape.forEach(row => {
      const rowDiv = document.createElement('div');
      rowDiv.style.display = 'flex';
      rowDiv.style.gap = '2px';
      row.forEach(cell => {
        const cellDiv = document.createElement('div');
        cellDiv.style.width = '24px'; // Match md:w-6
        cellDiv.style.height = '24px';
        cellDiv.style.borderRadius = '2px';
        if (cell) {
          // Extract the color class and map to an actual color for the drag image
          const colorClass = block.color;
          let bgColor = '#ef4444'; // default red
          if (colorClass.includes('blue')) bgColor = '#3b82f6';
          if (colorClass.includes('lime')) bgColor = '#a3e635';
          if (colorClass.includes('yellow')) bgColor = '#fde047';
          if (colorClass.includes('purple')) bgColor = '#a855f7';
          if (colorClass.includes('pink')) bgColor = '#ec4899';
          if (colorClass.includes('indigo')) bgColor = '#6366f1';
          if (colorClass.includes('teal')) bgColor = '#14b8a6';
          if (colorClass.includes('orange')) bgColor = '#f97316';
          if (colorClass.includes('cyan')) bgColor = '#06b6d4';
          cellDiv.style.backgroundColor = bgColor;
        } else {
          cellDiv.style.backgroundColor = 'transparent';
        }
        rowDiv.appendChild(cellDiv);
      });
      blockContainer.appendChild(rowDiv);
    });
    
    dragIcon.appendChild(blockContainer);
    document.body.appendChild(dragIcon);
    
    // Calculate center offset
    const cols = Math.max(...block.shape.map(r => r.length));
    const rows = block.shape.length;
    const offsetX = (cols * 24 + (cols - 1) * 2) / 2;
    const offsetY = (rows * 24 + (rows - 1) * 2) / 2;
    
    e.dataTransfer.setDragImage(dragIcon, offsetX, offsetY);
    
    // Cleanup
    setTimeout(() => {
      document.body.removeChild(dragIcon);
    }, 0);
  };

  const handleDragEnd = () => {
    setDraggedBlockIndex(null);
    setHoverPos(null);
  };

  const handleTouchStart = (e: React.TouchEvent, index: number | 'held', block: Block) => {
    const touch = e.touches[0];
    setTouchDragState({
      block,
      index,
      x: touch.clientX,
      y: touch.clientY,
    });
    setDraggedBlockIndex(index);
    setSelectedBlockIndex(index);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchDragState) return;
    const touch = e.touches[0];
    setTouchDragState(prev => prev ? { ...prev, x: touch.clientX, y: touch.clientY } : null);
    
    const targetY = touch.clientY - 120;
    const element = document.elementFromPoint(touch.clientX, targetY);
    if (element && element.hasAttribute('data-grid-r')) {
      const r = parseInt(element.getAttribute('data-grid-r')!);
      const c = parseInt(element.getAttribute('data-grid-c')!);
      if (!hoverPos || hoverPos.r !== r || hoverPos.c !== c) {
        setHoverPos({ r, c });
      }
    } else {
      setHoverPos(null);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchDragState) return;
    if (hoverPos) {
      placeBlock(hoverPos.r, hoverPos.c, touchDragState.index);
    } else {
      const touch = e.changedTouches[0];
      const targetY = touch.clientY - 120;
      const element = document.elementFromPoint(touch.clientX, targetY);
      if (element && element.closest('[data-set-aside]')) {
        handleSetAsideClick();
      }
    }
    setTouchDragState(null);
    setDraggedBlockIndex(null);
    setHoverPos(null);
  };

  const handleDragOver = (e: React.DragEvent, r: number, c: number) => {
    e.preventDefault();
    if (draggedBlockIndex !== null) {
      if (!hoverPos || hoverPos.r !== r || hoverPos.c !== c) {
        setHoverPos({ r, c });
      }
    }
  };

  const handleDrop = (e: React.DragEvent, r: number, c: number) => {
    e.preventDefault();
    if (draggedBlockIndex !== null) {
      placeBlock(r, c, draggedBlockIndex);
      setDraggedBlockIndex(null);
      setHoverPos(null);
    }
  };

  const handleRotate = (e: React.MouseEvent, index: number | 'held') => {
    e.stopPropagation();
    const block = index === 'held' ? heldBlock : availableBlocks[index];
    if (!block) return;

    if (!unlockedRotations.includes(block.id)) {
      if (rotatesAvailable > 0) {
        setRotatesAvailable(r => r - 1);
        setUnlockedRotations(prev => [...prev, block.id]);
      } else {
        return;
      }
    }

    const newShape = block.shape[0].map((_, i) => block.shape.map(row => row[i]).reverse());
    const newBlock = { ...block, shape: newShape };

    if (index === 'held') {
      setHeldBlock(newBlock);
    } else {
      const newAvailable = [...availableBlocks];
      newAvailable[index] = newBlock;
      setAvailableBlocks(newAvailable);
    }
  };

  const handleDiscard = (e: React.MouseEvent, index: number | 'held') => {
    e.stopPropagation();
    if (index === 'held') {
      setHeldBlock(null);
    } else {
      const newAvailable = [...availableBlocks];
      newAvailable[index] = null;
      if (newAvailable.every(b => b === null)) {
        setAvailableBlocks([generateBlock(), generateBlock(), generateBlock()]);
      } else {
        setAvailableBlocks(newAvailable);
      }
    }
    if (selectedBlockIndex === index) setSelectedBlockIndex(null);
    if (draggedBlockIndex === index) setDraggedBlockIndex(null);
    setHoverPos(null);
  };

  const restartGame = () => {
    setGrid(Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null)));
    setAvailableBlocks([generateBlock(), generateBlock(), generateBlock()]);
    setHeldBlock(null);
    setSelectedBlockIndex(null);
    setScore(0);
    setGameOver(false);
    setRotatesAvailable(0);
    setUnlockedRotations([]);
  };

  const renderBlock = (block: Block | null, index: number | 'held') => {
    if (!block) return <div className="w-full h-full" />;
    
    const isSelected = selectedBlockIndex === index;
    const isDragged = draggedBlockIndex === index;
    const canRotate = unlockedRotations.includes(block.id) || rotatesAvailable > 0;
    const isUnlocked = unlockedRotations.includes(block.id);
    const playable = isPlayable(block);
    
    return (
      <div className={`relative flex flex-col items-center justify-center w-full h-full ${block.isBonus ? 'drop-shadow-[0_0_8px_rgba(253,224,71,0.5)]' : ''}`}>
        <div 
          draggable
          onDragStart={(e) => handleDragStart(e, index, block)}
          onDragEnd={handleDragEnd}
          onTouchStart={(e) => handleTouchStart(e, index, block)}
          className={`flex flex-col items-center justify-center w-full h-full cursor-pointer transition-transform ${!playable ? 'opacity-30 grayscale' : ''} ${isSelected ? 'scale-110 drop-shadow-lg' : 'hover:scale-105'} ${isDragged ? 'opacity-50' : ''}`}
          onClick={() => setSelectedBlockIndex(isSelected ? null : index)}
          style={{ touchAction: 'none' }}
        >
          <div className="flex flex-col gap-[1px] md:gap-0.5 pointer-events-none">
            {block.shape.map((row, r) => (
              <div key={r} className="flex gap-[1px] md:gap-0.5">
                {row.map((cell, c) => (
                  <div 
                    key={c} 
                    className={`w-3 h-3 sm:w-4 sm:h-4 md:w-5 md:h-5 rounded-[1px] md:rounded-sm ${cell ? block.color : 'bg-transparent'}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
        {isSelected && (
          <button
            onClick={(e) => handleRotate(e, index)}
            disabled={!canRotate}
            className={`absolute -top-2 -right-2 md:-top-3 md:-right-3 p-1 md:p-1.5 rounded-full shadow-lg transition-colors z-20 ${canRotate ? (isUnlocked ? 'bg-blue-500 hover:bg-blue-400 text-white' : 'bg-yellow-300 hover:bg-yellow-200 text-black') : 'bg-zinc-700 text-zinc-500 cursor-not-allowed'}`}
            title={isUnlocked ? "Rotate (Free)" : "Rotate (Costs 1 Charge)"}
          >
            <RotateCcw size={12} className="md:w-[14px] md:h-[14px]" />
          </button>
        )}
        {block.isBonus && (
          <button
            onClick={(e) => handleDiscard(e, index)}
            className="absolute -top-2 -left-2 md:-top-3 md:-left-3 p-1 md:p-1.5 rounded-full shadow-lg transition-colors z-20 bg-red-500 hover:bg-red-400 text-white"
            title="Discard Bonus Block"
          >
            <Trash2 size={12} className="md:w-[14px] md:h-[14px]" />
          </button>
        )}
        {block.isBonus && !isSelected && (
          <div className="absolute -top-2 -right-2 md:-top-3 md:-right-3 p-1 md:p-1.5 rounded-full shadow-lg z-10 bg-yellow-300 text-black pointer-events-none">
            <Sparkles size={12} className="md:w-[14px] md:h-[14px]" />
          </div>
        )}
      </div>
    );
  };

  const activeBlockIndex = draggedBlockIndex !== null ? draggedBlockIndex : selectedBlockIndex;
  const activeBlock = activeBlockIndex === 'held' ? heldBlock : (activeBlockIndex !== null ? availableBlocks[activeBlockIndex] : null);
  const isValidHover = activeBlock && hoverPos ? canPlace(activeBlock, hoverPos.r, hoverPos.c, grid) : false;

  return (
    <div 
      className="fixed inset-0 bg-zinc-950 text-zinc-100 flex flex-col items-center py-2 md:py-8 font-sans selection:bg-zinc-800 overflow-hidden touch-none"
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {touchDragState && (
        <div 
          className={`fixed pointer-events-none z-50 transition-opacity duration-150 ${hoverPos ? 'opacity-0' : 'opacity-100'}`}
          style={{ 
            left: touchDragState.x, 
            top: touchDragState.y - 120,
            transform: 'translate(-50%, -50%)'
          }}
        >
          <div className="flex flex-col gap-[1px] opacity-90 scale-150 drop-shadow-2xl">
            {touchDragState.block.shape.map((row, r) => (
              <div key={r} className="flex gap-[1px]">
                {row.map((cell, c) => (
                  <div 
                    key={c} 
                    className={`w-4 h-4 rounded-[1px] ${cell ? touchDragState.block.color : 'bg-transparent'}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="max-w-5xl w-full h-full px-2 md:px-4 flex flex-col items-center gap-2 md:gap-8">
        
        <div className="flex justify-between w-full max-w-[400px] md:max-w-3xl items-end px-2 shrink-0">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-1 md:mb-2">Block Fit</h1>
            <div className="relative">
              <p className="text-zinc-400 text-sm md:text-base">Score: <span className="text-xl md:text-2xl font-mono text-white">{score}</span></p>
              <AnimatePresence>
                {scorePopups.map(popup => (
                  <motion.div
                    key={popup.id}
                    initial={{ opacity: 0, y: 0, scale: 0.8 }}
                    animate={{ opacity: 1, y: -30, scale: 1.2 }}
                    exit={{ opacity: 0, y: -50 }}
                    className="absolute left-12 md:left-16 top-0 text-green-400 font-bold text-lg md:text-xl pointer-events-none"
                  >
                    +{popup.score}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-1">
              <span className="text-[10px] md:text-xs text-zinc-400 uppercase tracking-wider mr-1">Rotates:</span>
              {[...Array(5)].map((_, i) => (
                <div key={i} className={`w-2 h-2 md:w-3 md:h-3 rounded-full ${i < rotatesAvailable ? 'bg-yellow-300 shadow-[0_0_8px_rgba(253,224,71,0.6)]' : 'bg-zinc-800'}`} />
              ))}
            </div>
            <button 
              onClick={restartGame}
              className="flex items-center gap-1 md:gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 transition-colors text-xs md:text-sm font-medium"
            >
              <RotateCcw size={14} />
              Restart
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-2 md:gap-8 items-center md:items-start justify-center w-full flex-1 min-h-0">
          
          {/* Grid */}
          <div className="relative bg-zinc-900 p-2 md:p-3 rounded-xl shadow-2xl border border-zinc-800 w-full max-w-[min(100vw-16px,50vh)] md:max-w-[450px] aspect-square shrink-0">
            <div 
              className="grid gap-[1px] bg-zinc-800 border border-zinc-800 w-full h-full"
              style={{ 
                gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${GRID_SIZE}, minmax(0, 1fr))`
              }}
              onMouseLeave={() => setHoverPos(null)}
            >
              {grid.map((row, r) => (
                row.map((cell, c) => {
                  let previewColor = null;
                  let isInvalidPreview = false;
                  let isPreview = false;
                  
                  if (activeBlock && hoverPos) {
                    const rDiff = r - hoverPos.r;
                    const cDiff = c - hoverPos.c;
                    if (rDiff >= 0 && rDiff < activeBlock.shape.length && cDiff >= 0 && cDiff < activeBlock.shape[rDiff].length) {
                      if (activeBlock.shape[rDiff][cDiff]) {
                        previewColor = activeBlock.color;
                        isPreview = true;
                        if (!isValidHover) {
                          isInvalidPreview = true;
                        }
                      }
                    }
                  }

                  let isClearing = clearingCells.some(pos => pos.r === r && pos.c === c);

                  return (
                    <div 
                      key={`${r}-${c}`}
                      data-grid-r={r}
                      data-grid-c={c}
                      className={`w-full h-full transition-all duration-200 ${cell || previewColor || 'bg-zinc-950'} ${isInvalidPreview ? 'bg-red-500/50' : ''} ${isPreview && !cell && isValidHover ? 'ring-2 ring-white/60 ring-inset brightness-125 z-10' : ''} ${isClearing ? 'scale-0 opacity-0 rotate-45' : 'scale-100 opacity-100 rotate-0'}`}
                      style={{ opacity: isPreview && !cell ? (isValidHover ? 0.9 : 0.4) : (isClearing ? 0 : 1) }}
                      onMouseEnter={() => draggedBlockIndex === null && setHoverPos({r, c})}
                      onClick={() => placeBlock(r, c)}
                      onDragOver={(e) => handleDragOver(e, r, c)}
                      onDrop={(e) => handleDrop(e, r, c)}
                    />
                  );
                })
              ))}
            </div>

            {gameOver && (
              <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center rounded-xl z-10">
                <h2 className="text-4xl font-bold text-white mb-4">Game Over</h2>
                <p className="text-zinc-300 mb-6">Final Score: <span className="font-mono text-xl text-white">{score}</span></p>
                <button 
                  onClick={restartGame}
                  className="px-6 py-3 rounded-full bg-white text-black font-semibold hover:bg-zinc-200 transition-transform active:scale-95"
                >
                  Play Again
                </button>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex flex-row md:flex-col gap-2 md:gap-6 w-full max-w-[min(100vw-16px,50vh)] md:max-w-none justify-center shrink-0">
            
            {/* Available Blocks */}
            <div className="bg-zinc-900 p-2 md:p-6 rounded-xl border border-zinc-800 flex flex-col items-center flex-[2] md:flex-none">
              <h3 className="text-[10px] md:text-sm font-medium text-zinc-400 uppercase tracking-wider mb-1 md:mb-4">Available</h3>
              <div className="flex flex-row md:flex-col gap-2 md:gap-4 w-full justify-around md:justify-start">
                {availableBlocks.map((block, i) => (
                  <div key={i} className="w-16 h-16 sm:w-20 sm:h-20 md:w-28 md:h-28 bg-zinc-950 rounded-lg flex items-center justify-center">
                    {renderBlock(block, i)}
                  </div>
                ))}
              </div>
            </div>

            {/* Set Aside */}
            <div className="bg-zinc-900 p-2 md:p-6 rounded-xl border border-zinc-800 flex flex-col items-center justify-center flex-1 md:flex-none">
              <h3 className="text-[10px] md:text-sm font-medium text-zinc-400 uppercase tracking-wider mb-1 md:mb-4">Set Aside</h3>
              <div 
                data-set-aside="true"
                className={`w-16 h-16 sm:w-20 sm:h-20 md:w-32 md:h-32 rounded-lg border-2 border-dashed flex items-center justify-center transition-colors ${selectedBlockIndex !== null && selectedBlockIndex !== 'held' ? 'border-zinc-500 hover:border-white hover:bg-zinc-800 cursor-pointer' : 'border-zinc-800'} ${draggedBlockIndex !== null && draggedBlockIndex !== 'held' ? 'border-zinc-500 bg-zinc-800/50' : ''}`}
                onClick={handleSetAsideClick}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleSetAsideClick}
              >
                {renderBlock(heldBlock, 'held')}
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
